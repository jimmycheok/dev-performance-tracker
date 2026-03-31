'use client';

import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { FileText, Download, Trash2, Upload } from 'lucide-react';

const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
];

const ACCEPTED_EXTENSIONS = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg';
const MAX_SIZE_BYTES = 52_428_800; // 50 MB

interface DocumentItem {
  id: string;
  name: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: { id: string; name: string };
  uploadedAt: string;
}

interface DocumentUploadPanelProps {
  projectId: string;
  canUpload: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUploadPanel({ projectId, canUpload }: DocumentUploadPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const { data: documents, isLoading } = useQuery({
    queryKey: ['project-documents', projectId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DocumentItem[] }>(
        `/api/v1/projects/${projectId}/documents`,
      );
      return res.data.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      await apiClient.delete(`/api/v1/projects/${projectId}/documents/${documentId}`);
    },
    onSuccess: () => {
      toast({ title: 'Document deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['project-documents', projectId] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete document.', variant: 'destructive' });
    },
  });

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Accepted types: PDF, Word, Excel, PNG, JPG',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 50 MB.',
        variant: 'destructive',
      });
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Step 1: Get presigned URL
      const urlRes = await apiClient.post<{
        data: { uploadUrl: string; fileUrl: string; documentId: string };
      }>(`/api/v1/projects/${projectId}/documents/upload-url`, {
        fileName: selectedFile.name,
        contentType: selectedFile.type,
        fileSize: selectedFile.size,
      });

      const { uploadUrl, documentId } = urlRes.data.data;

      // Step 2: Upload to S3 with progress tracking
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed: ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error('Upload network error'));
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', selectedFile.type);
        xhr.send(selectedFile);
      });

      // Step 3: Confirm upload
      await apiClient.post(`/api/v1/projects/${projectId}/documents/confirm`, {
        documentId,
        name: selectedFile.name,
      });

      toast({ title: 'Document uploaded successfully.' });
      setSelectedFile(null);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      void queryClient.invalidateQueries({ queryKey: ['project-documents', projectId] });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      toast({ title: 'Upload failed', description: message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Upload area — visible to Super Admin only */}
      {canUpload && (
        <div className="bg-zinc-900 border border-zinc-800 border-dashed rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileSelect}
              className="hidden"
              id="doc-upload-input"
            />
            <label
              htmlFor="doc-upload-input"
              className="cursor-pointer flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Choose file
            </label>
            {selectedFile && (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <FileText className="h-4 w-4 text-zinc-500 shrink-0" />
                <span className="text-sm text-zinc-300 truncate">{selectedFile.name}</span>
                <span className="text-xs text-zinc-500 shrink-0">{formatFileSize(selectedFile.size)}</span>
              </div>
            )}
          </div>

          {isUploading && (
            <div className="space-y-1.5">
              <Progress value={uploadProgress} className="h-1.5 bg-zinc-800" />
              <p className="text-xs text-zinc-500">{uploadProgress}% uploaded</p>
            </div>
          )}

          {selectedFile && !isUploading && (
            <Button
              size="sm"
              onClick={() => void handleUpload()}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Upload Document
            </Button>
          )}

          <p className="text-xs text-zinc-600">
            Accepted: PDF, Word, Excel, PNG, JPG — Max 50 MB
          </p>
        </div>
      )}

      {/* Document list */}
      {isLoading ? (
        <p className="text-zinc-500 text-sm">Loading documents...</p>
      ) : !documents || documents.length === 0 ? (
        <p className="text-zinc-600 text-sm italic">No documents uploaded yet.</p>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-4 w-4 text-zinc-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm text-zinc-200 font-medium truncate">{doc.name}</p>
                  <p className="text-xs text-zinc-500">
                    {formatFileSize(doc.fileSize)} · {doc.uploadedBy.name} ·{' '}
                    {new Date(doc.uploadedAt).toLocaleDateString('en-MY')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-3">
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-400 hover:text-blue-400 transition-colors"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </a>
                {canUpload && (
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${doc.name}"?`)) {
                        deleteMutation.mutate(doc.id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    className="text-zinc-500 hover:text-red-400 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
