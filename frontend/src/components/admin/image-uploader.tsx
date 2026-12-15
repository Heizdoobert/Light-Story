"use client";

import React, { useRef, useState } from "react";
import { Upload, X, FileArchive, CheckCircle2 } from "lucide-react";
import { uploadToR2 } from "@/lib/r2/upload";
import { resizeImageFile } from "@/lib/r2/resize";
import { processCbzFile } from "@/lib/r2/cbz-processor";
import { getR2ImageUrl } from "@/lib/utils/image-url";
import Image from "next/image";
import { cbzBasename, isCbzOrZipFile } from "@/lib/r2/cbz-name";
import { toast } from "sonner";
import { useLanguage } from "@/context/LanguageContext";
import { formatBytes, DEFAULT_MAX_FILE_SIZE, storageManager, StorageManager } from "@/sdk";
import { loadComponent } from "@/sdk";

export interface ImageUploaderProps {
  onImagesUploaded?: (urls: string[]) => void;
  onCbzName?: (name: string) => void;
  onCbzProcessed?: (name: string, urls: string[]) => void;
  onValidationError?: (file: File, reason: string) => void;
  bulkChapters?: boolean;
  folder?: string;
  maxSizeBytes?: number;
}

export function ImageUploader({
  onImagesUploaded,
  onCbzName,
  onCbzProcessed,
  onValidationError,
  bulkChapters = false,
  folder = "chapters",
  maxSizeBytes = DEFAULT_MAX_FILE_SIZE,
}: ImageUploaderProps) {
  const [previews, setPreviews] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [progressMsg, setProgressMsg] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { t } = useLanguage();

  const processFiles = async (files: FileList | File[]) => {
    if (isUploading) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    // Lazy‑load StorageManager from the dynamic SDK with safe fallback to storageManager instance
    const getStorageManager = async (): Promise<StorageManager> => {
      try {
        const loaded = await loadComponent('storageManager');
        if (loaded && typeof loaded.validate === 'function') return loaded;
        if (loaded && typeof loaded === 'function') return new loaded(storageManager.http);
      } catch {
        // Fallback to static storageManager
      }
      return storageManager;
    };

    // Validate size and format policies via SDK StorageManager
    for (const file of list) {
      const storageMgr = await getStorageManager();
      const validation = storageMgr.validate(
        { size: file.size, name: file.name, type: file.type },
        { maxSizeBytes }
      );
      if (!validation.valid) {
        const reason = validation.error || t("admin_uploader_invalid_file");
        toast.error(t("admin_uploader_invalid_toast").replace("{name}", file.name).replace("{size}", formatBytes(file.size)).replace("{reason}", reason));
        onValidationError?.(file, reason);
        return;
      }
    }

    setIsUploading(true);
    setProgressMsg("");
    const uploadedUrls: string[] = [];

    const handleCbz = async (file: File) => {
      const name = cbzBasename(file.name);
      if (name) onCbzName?.(name);
      toast.info(t("admin_uploader_extracting").replace("{name}", file.name).replace("{size}", formatBytes(file.size)));
      const cbzRes = await processCbzFile(file, folder, (_curr, _tot, msg) => {
        setProgressMsg(msg);
      });

      if (cbzRes.success && cbzRes.urls.length > 0 && cbzRes.failed === 0) {
        if (bulkChapters) {
          onCbzProcessed?.(name, cbzRes.urls);
        } else {
          uploadedUrls.push(...cbzRes.urls);
        }
        toast.success(t("admin_uploader_uploaded_pages").replace("{count}", String(cbzRes.urls.length)).replace("{name}", file.name).replace("{size}", formatBytes(file.size)));
      } else if (cbzRes.failed > 0) {
        toast.error(
          t("admin_uploader_partial_failed")
            .replace("{name}", file.name)
            .replace(
              "{reason}",
              cbzRes.error ||
                t("admin_uploader_pages_failed").replace("{count}", String(cbzRes.failed)),
            ),
        );
      } else {
        toast.error(cbzRes.error || t("admin_uploader_extract_failed").replace("{name}", file.name));
      }
    };

    const handleImage = async (file: File, i: number, total: number) => {
      setProgressMsg(t("admin_uploader_uploading_image").replace("{current}", String(i)).replace("{total}", String(total)).replace("{size}", formatBytes(file.size)));
      const resized = await resizeImageFile(file);
      const res = await uploadToR2(resized.file, folder);
      if (res.success && res.url) {
        uploadedUrls.push(res.url);
      } else {
        toast.error(t("admin_uploader_upload_failed").replace("{name}", file.name).replace("{size}", formatBytes(file.size)));
      }
    };

    const cbzList = list.filter(isCbzOrZipFile);
    const imageList = list.filter((f) => !isCbzOrZipFile(f));

    if (bulkChapters) {
      cbzList.sort((a, b) => a.name.localeCompare(b.name));
      let next = 0;
      const workers = Array.from({ length: Math.min(3, cbzList.length) }, async () => {
        while (next < cbzList.length) {
          const file = cbzList[next++];
          await handleCbz(file);
        }
      });
      await Promise.all(workers);
    } else {
      let imgIdx = 0;
      for (const file of [...cbzList, ...imageList]) {
        if (isCbzOrZipFile(file)) {
          await handleCbz(file);
        } else {
          imgIdx += 1;
          await handleImage(file, imgIdx, imageList.length);
        }
      }
    }

    setIsUploading(false);
    setProgressMsg("");
    if (inputRef.current) inputRef.current.value = "";
    if (uploadedUrls.length > 0) {
      setPreviews((prev) => [...prev, ...uploadedUrls]);
      onImagesUploaded?.(uploadedUrls);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    void processFiles(e.target.files ?? []);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void processFiles(e.dataTransfer.files);
  };

  const removePreview = (index: number) => {
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-8 transition-all cursor-pointer group ${
          isDragging
            ? "border-orange-500 bg-orange-500/10"
            : "border-slate-300 dark:border-slate-700 hover:border-orange-500 dark:hover:border-orange-500 hover:bg-slate-50 dark:hover:bg-slate-800/50"
        }`}
      >
        <div className="flex items-center gap-2 mb-2">
          <Upload size={32} className="text-slate-400 group-hover:text-orange-500 transition-colors" />
          <FileArchive size={32} className="text-slate-400 group-hover:text-orange-500 transition-colors" />
        </div>
        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 text-center">
          {t("admin_uploader_drop_title")} <strong>{t("admin_uploader_drop_formats")}</strong>
        </span>
        <span className="text-xs text-slate-400 mt-1 text-center">
          {t("admin_uploader_drop_before")} <strong>.cbz</strong> {t("admin_uploader_drop_after").replace("{size}", formatBytes(maxSizeBytes))}
        </span>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.cbz,.zip,application/x-cbz,application/zip,application/x-zip-compressed"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>

      {isUploading && (
        <div className="p-4 bg-orange-500/10 border border-orange-500/30 rounded-xl flex items-center gap-3 text-xs font-semibold text-orange-500 animate-pulse">
          <FileArchive size={20} className="shrink-0" />
          <span>{progressMsg || t("admin_uploader_processing")}</span>
        </div>
      )}

      {previews.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
            <span className="flex items-center gap-1.5 text-emerald-500">
              <CheckCircle2 size={14} /> {t("admin_uploader_uploaded_count").replace("{count}", String(previews.length))}
            </span>
            <button
              type="button"
              onClick={() => setPreviews([])}
              className="text-rose-500 hover:underline"
            >
              {t("clear_all")}
            </button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3 max-h-80 overflow-y-auto p-2 bg-slate-950/40 rounded-xl border border-slate-800">
            {previews.map((src, i) => (
              <div key={i} className="relative aspect-[3/4] rounded-xl overflow-hidden border border-slate-700 bg-slate-900 group">
                <Image src={getR2ImageUrl(src)} alt={t("admin_uploader_page_alt").replace("{page}", String(i + 1))} loading="lazy" className="w-full h-full object-cover" />
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/80 text-[10px] font-bold text-white rounded">
                  P.{i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removePreview(i)}
                  className="absolute top-1 right-1 p-1 bg-black/80 text-white rounded-full hover:bg-red-600 transition-colors"
                  title={t("admin_uploader_remove_page")}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default ImageUploader;
