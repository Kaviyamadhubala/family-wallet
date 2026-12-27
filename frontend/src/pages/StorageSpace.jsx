
import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Download,
  Trash2,
  Eye,
  Lock,
  FolderOpen,
  RefreshCw,
  X,
  ShieldCheck,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';

import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf'
];

export default function StorageSpace() {
  const { lang } = useLanguage();
  const isTamil = lang === 'ta';

  const fileInputRef = useRef(null);

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [preview, setPreview] = useState(null);

  const text = {
    title: isTamil ? 'எனது சேமிப்பு இடம்' : 'My Storage Space',
    subtitle: isTamil
      ? 'உங்களுடைய தனிப்பட்ட ஆவணங்களைப் பாதுகாப்பாகச் சேமிக்கவும்.'
      : 'Securely store and manage your personal documents.',
    privacy: isTamil
      ? 'உங்கள் ஆவணங்களை நீங்கள் மட்டுமே அணுக முடியும்.'
      : 'Only you can access your personal documents.',
    upload: isTamil ? 'ஆவணத்தை பதிவேற்றவும்' : 'Upload Document',
    uploadHint: isTamil
      ? 'JPG, PNG அல்லது PDF கோப்புகளைத் தேர்ந்தெடுக்கவும்.'
      : 'Choose JPG, PNG or PDF files.',
    maxSize: isTamil ? 'அதிகபட்ச அளவு: 10 MB' : 'Maximum size: 10 MB',
    myFiles: isTamil ? 'எனது ஆவணங்கள்' : 'My Documents',
    noFiles: isTamil
      ? 'இதுவரை ஆவணங்கள் எதுவும் பதிவேற்றப்படவில்லை.'
      : 'You have not uploaded any documents yet.',
    uploadFirst: isTamil
      ? 'உங்கள் முதல் ஆவணத்தைப் பதிவேற்றவும்.'
      : 'Upload your first document to get started.',
    view: isTamil ? 'பார்க்க' : 'View',
    download: isTamil ? 'பதிவிறக்க' : 'Download',
    delete: isTamil ? 'நீக்க' : 'Delete',
    uploading: isTamil ? 'பதிவேற்றப்படுகிறது...' : 'Uploading...',
    loading: isTamil ? 'ஏற்றப்படுகிறது...' : 'Loading...',
    refresh: isTamil ? 'புதுப்பிக்க' : 'Refresh',
    confirmDelete: isTamil
      ? 'இந்த ஆவணத்தை நிச்சயமாக நீக்க வேண்டுமா?'
      : 'Are you sure you want to delete this document?',
    uploadSuccess: isTamil
      ? 'ஆவணம் வெற்றிகரமாக பதிவேற்றப்பட்டது.'
      : 'Document uploaded successfully.',
    deleteSuccess: isTamil
      ? 'ஆவணம் நீக்கப்பட்டது.'
      : 'Document deleted successfully.',
    invalidType: isTamil
      ? 'JPG, PNG மற்றும் PDF கோப்புகள் மட்டுமே அனுமதிக்கப்படும்.'
      : 'Only JPG, PNG and PDF files are allowed.',
    tooLarge: isTamil
      ? 'கோப்பின் அளவு 10 MB-ஐ விட அதிகமாக இருக்கக்கூடாது.'
      : 'File size must not exceed 10 MB.',
    uploadError: isTamil
      ? 'பதிவேற்றம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.'
      : 'Upload failed. Please try again.',
    deleteError: isTamil
      ? 'ஆவணத்தை நீக்க முடியவில்லை.'
      : 'Could not delete the document.',
    loadError: isTamil
      ? 'ஆவணங்களை ஏற்ற முடியவில்லை.'
      : 'Could not load your documents.',
    previewError: isTamil
      ? 'ஆவணத்தைத் திறக்க முடியவில்லை.'
      : 'Could not open the document.',
    cancel: isTamil ? 'ரத்து செய்' : 'Cancel',
    close: isTamil ? 'மூடு' : 'Close',
    fileCount: isTamil ? 'ஆவணங்கள்' : 'files',
    privateTitle: isTamil
      ? 'தனிப்பட்ட பாதுகாப்பு'
      : 'Private and Secure',
    privateDescription: isTamil
      ? 'உங்கள் ஆவணங்கள் மற்ற உறுப்பினர்களுக்கும் நிர்வாகிக்கும் கிடைக்காது.'
      : 'Your documents are private and are not available to other members or administrators.'
  };

  const fetchFiles = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/api/storage/files');

      setFiles(response.data.files || []);
    } catch (err) {
      console.error('Storage list error:', err);
      setError(err.response?.data?.detail || text.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const formatSize = (bytes) => {
    if (!bytes) return '0 KB';

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (date) => {
    if (!date) return '-';

    return new Date(date).toLocaleDateString(
      isTamil ? 'ta-IN' : 'en-IN',
      {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }
    );
  };

  const handleFileSelection = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');
    setSuccess('');

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(text.invalidType);
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError(text.tooLarge);
      event.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploading(true);

      await api.post('/api/storage/upload', formData);

      setSuccess(text.uploadSuccess);

      await fetchFiles();
    } catch (err) {
      console.error('Upload error:', err);
      setError(err.response?.data?.detail || text.uploadError);
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleView = async (file) => {
    setError('');

    try {
      const response = await api.get(
        `/api/storage/files/${file.id}/view`
      );

      setPreview({
        ...file,
        url: response.data.url
      });
    } catch (err) {
      console.error('Preview error:', err);
      setError(err.response?.data?.detail || text.previewError);
    }
  };

  const handleDownload = async (file) => {
    setError('');

    try {
      const response = await api.get(
        `/api/storage/files/${file.id}/download`
      );

      const link = document.createElement('a');
      link.href = response.data.url;
      link.download = file.filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download error:', err);
      setError(err.response?.data?.detail || text.previewError);
    }
  };

  const handleDelete = async (file) => {
    const confirmed = window.confirm(text.confirmDelete);

    if (!confirmed) return;

    setError('');
    setSuccess('');

    try {
      setDeletingId(file.id);

      await api.delete(`/api/storage/files/${file.id}`);

      setFiles((previous) =>
        previous.filter((item) => item.id !== file.id)
      );

      if (preview?.id === file.id) {
        setPreview(null);
      }

      setSuccess(text.deleteSuccess);
    } catch (err) {
      console.error('Delete error:', err);
      setError(err.response?.data?.detail || text.deleteError);
    } finally {
      setDeletingId(null);
    }
  };

  const isImage = (file) =>
    file.content_type?.startsWith('image/');

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
              <Lock className="text-purple-700" size={25} />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              {text.title}
            </h1>
          </div>

          <p className="text-slate-500 text-sm">
            {text.subtitle}
          </p>
        </div>

        <button
          onClick={fetchFiles}
          disabled={loading}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
          {text.refresh}
        </button>

      </div>

      {/* Privacy Card */}
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 flex items-start gap-3">
        <ShieldCheck className="text-purple-700 mt-1 shrink-0" size={24} />

        <div>
          <h3 className="font-semibold text-purple-900">
            {text.privateTitle}
          </h3>

          <p className="text-sm text-purple-800 mt-1">
            {text.privacy} {text.privateDescription}
          </p>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div className="flex items-start gap-2 bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl">
          <CheckCircle2 size={20} className="shrink-0 mt-0.5" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      {/* Upload Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
            <Upload className="text-purple-700" size={21} />
          </div>

          <div>
            <h2 className="font-bold text-lg text-slate-800">
              {text.upload}
            </h2>

            <p className="text-xs text-slate-500">
              {text.uploadHint}
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
          onChange={handleFileSelection}
          className="hidden"
          disabled={uploading}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="w-full border-2 border-dashed border-purple-300 hover:border-purple-500 hover:bg-purple-50 rounded-2xl p-8 flex flex-col items-center justify-center transition disabled:opacity-50"
        >
          {uploading ? (
            <>
              <RefreshCw size={34} className="text-purple-600 animate-spin mb-3" />
              <span className="font-semibold text-purple-700">
                {text.uploading}
              </span>
            </>
          ) : (
            <>
              <Upload size={36} className="text-purple-600 mb-3" />

              <span className="font-semibold text-purple-700">
                {text.upload}
              </span>

              <span className="text-xs text-slate-500 mt-2">
                {text.maxSize}
              </span>
            </>
          )}
        </button>

      </div>

      {/* Documents Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">

        <div className="flex items-center justify-between gap-3 mb-5">

          <div className="flex items-center gap-3">
            <FolderOpen className="text-purple-700" size={23} />

            <h2 className="text-lg font-bold text-slate-800">
              {text.myFiles}
            </h2>
          </div>

          <span className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-semibold">
            {files.length} {text.fileCount}
          </span>

        </div>

        {loading ? (
          <div className="py-12 text-center">
            <RefreshCw className="animate-spin text-purple-600 mx-auto mb-3" size={30} />
            <p className="text-slate-500">{text.loading}</p>
          </div>
        ) : files.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FolderOpen size={30} className="text-slate-400" />
            </div>

            <h3 className="font-semibold text-slate-700">
              {text.noFiles}
            </h3>

            <p className="text-sm text-slate-500 mt-2">
              {text.uploadFirst}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {files.map((file) => (
              <div
                key={file.id}
                className="border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow"
              >

                <div className="flex items-start gap-3">

                  <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                    {isImage(file) ? (
                      <ImageIcon className="text-purple-600" size={25} />
                    ) : (
                      <FileText className="text-purple-600" size={25} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className="font-semibold text-slate-800 text-sm break-words"
                      title={file.filename}
                    >
                      {file.filename}
                    </p>

                    <p className="text-xs text-slate-500 mt-1">
                      {formatSize(file.file_size)}
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      {formatDate(file.uploaded_at)}
                    </p>
                  </div>

                </div>

                <div className="grid grid-cols-3 gap-2 mt-4">

                  <button
                    onClick={() => handleView(file)}
                    className="flex items-center justify-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg py-2 text-xs font-semibold"
                  >
                    <Eye size={15} />
                    {text.view}
                  </button>

                  <button
                    onClick={() => handleDownload(file)}
                    className="flex items-center justify-center gap-1 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg py-2 text-xs font-semibold"
                  >
                    <Download size={15} />
                    {text.download}
                  </button>

                  <button
                    onClick={() => handleDelete(file)}
                    disabled={deletingId === file.id}
                    className="flex items-center justify-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                    {deletingId === file.id ? '...' : text.delete}
                  </button>

                </div>

              </div>
            ))}

          </div>
        )}

      </div>

      {/* File Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6">

          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">

            <div className="flex items-center justify-between p-4 border-b border-slate-200 gap-3">

              <div className="min-w-0">
                <h3 className="font-bold text-slate-800 truncate">
                  {preview.filename}
                </h3>

                <p className="text-xs text-slate-500">
                  {formatSize(preview.file_size)}
                </p>
              </div>

              <button
                onClick={() => setPreview(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                aria-label={text.close}
              >
                <X size={22} />
              </button>

            </div>

            <div className="flex-1 min-h-0 overflow-auto bg-slate-100 flex items-center justify-center p-3">

              {preview.content_type === 'application/pdf' ? (
                <iframe
                  src={preview.url}
                  title={preview.filename}
                  className="w-full h-[70vh] bg-white rounded-lg"
                />
              ) : (
                <img
                  src={preview.url}
                  alt={preview.filename}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                />
              )}

            </div>

            <div className="flex justify-end gap-3 p-4 border-t border-slate-200">

              <button
                onClick={() => setPreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                {text.close}
              </button>

              <button
                onClick={() => handleDownload(preview)}
                className="px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 flex items-center gap-2"
              >
                <Download size={17} />
                {text.download}
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
