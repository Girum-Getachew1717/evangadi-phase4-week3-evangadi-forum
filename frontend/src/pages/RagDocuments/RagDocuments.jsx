import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Search, Send, Upload } from 'lucide-react';
import RagAnswerBody from '../../components/RagAnswerBody/RagAnswerBody.jsx';
import { ragService } from '../../services/rag/rag.service.js';
import ui from '../../styles/pageStates.module.css';
import styles from './RagDocuments.module.css';

const MAX_UPLOAD_MB = 10;
const MAX_QUESTION_LENGTH = 2000;
const TABS = [
  { id: 'ask', label: 'Ask AI' },
  { id: 'search', label: 'Semantic Search' },
  { id: 'preview', label: 'PDF Preview' },
];

const getErrorMessage = (err, fallback) =>
  err?.response?.data?.msg || err?.response?.data?.message || err?.message || fallback;

export default function RagDocuments() {
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const fileInputRef = useRef(null);

  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState('ask');

  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState('');
  const [askResult, setAskResult] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const selectedDoc = documents.find((doc) => doc.documentId === selectedId) || null;
  const isReady = selectedDoc?.status === 'ready';

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    setListError('');
    try {
      setDocuments(await ragService.listDocuments());
    } catch (err) {
      setDocuments([]);
      setListError(getErrorMessage(err, 'Could not load your documents.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Load the PDF only when the Preview tab is open for a document
  useEffect(() => {
    if (activeTab !== 'preview' || !selectedDoc) return undefined;
    let url = '';
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    ragService
      .getDocumentFileUrl(selectedDoc.documentId)
      .then((blobUrl) => {
        if (cancelled) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        url = blobUrl;
        setPreviewUrl(blobUrl);
      })
      .catch((err) => {
        if (!cancelled) setPreviewError(getErrorMessage(err, 'Could not load the PDF.'));
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setPreviewUrl('');
    };
  }, [activeTab, selectedDoc]);

  const validateFile = (file) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) return 'Only PDF files are accepted.';
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `PDF files must be ${MAX_UPLOAD_MB} MB or smaller.`;
    return '';
  };

  const handleUpload = async (file) => {
    const validationError = validateFile(file);
    setUploadError('');
    setUploadMessage('');
    if (validationError) {
      setUploadError(validationError);
      return;
    }
    setIsUploading(true);
    try {
      const doc = await ragService.uploadDocument(file);
      setUploadMessage(
        doc?.status === 'ready'
          ? 'Document uploaded and processed.'
          : 'Document uploaded, but processing has not finished yet.',
      );
      await loadDocuments();
      if (doc?.documentId) selectDocument(doc.documentId);
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Upload failed. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file && !isUploading) handleUpload(file);
  };

  const handleFileInput = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) handleUpload(file);
  };

  const selectDocument = (documentId) => {
    setSelectedId(documentId);
    setActiveTab('ask');
    setQuestion('');
    setAskError('');
    setAskResult(null);
    setSearchText('');
    setSearchError('');
    setSearchResults(null);
  };

  const handleAsk = async (event) => {
    event.preventDefault();
    const text = question.trim();
    if (!selectedDoc || !text) return;
    if (text.length > MAX_QUESTION_LENGTH) {
      setAskError(`Question must be ${MAX_QUESTION_LENGTH} characters or fewer.`);
      return;
    }
    setIsAsking(true);
    setAskError('');
    setAskResult(null);
    try {
      setAskResult(await ragService.queryDocument(selectedDoc.documentId, text));
    } catch (err) {
      setAskError(getErrorMessage(err, 'Could not get an answer. Please try again.'));
    } finally {
      setIsAsking(false);
    }
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const text = searchText.trim();
    if (!selectedDoc || !text) return;
    setIsSearching(true);
    setSearchError('');
    setSearchResults(null);
    try {
      const data = await ragService.searchDocument(selectedDoc.documentId, text);
      setSearchResults(data?.results || []);
    } catch (err) {
      setSearchError(getErrorMessage(err, 'Search failed. Please try again.'));
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className={styles.rag}>
      <section className={styles.rag__intro}>
        <p className={styles.rag__eyebrow}>KNOWLEDGE BASE</p>
        <h1 className={styles.rag__title}>Private PDF library</h1>
        <p className={styles.rag__text}>
          Upload study or reference PDFs to your own workspace. Ask questions, search by meaning,
          or preview the file. Other users never see your uploads.
        </p>
      </section>

      <div className={styles.rag__columns}>
        <aside className={styles.rag__sidebar}>
          <div
            className={`${styles.rag__dropzone} ${isDragging ? styles['rag__dropzone--active'] : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
          >
            <Upload size={20} aria-hidden />
            <p className={styles.rag__dropText}>
              {isUploading ? 'Uploading…' : 'Drop a PDF here or click to browse'}
            </p>
            <p className={styles.rag__dropHint}>PDF only, up to {MAX_UPLOAD_MB} MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileInput}
              className={styles.rag__fileInput}
              disabled={isUploading}
            />
          </div>
          {uploadError ? <p className={styles.rag__error} role="alert">{uploadError}</p> : null}
          {uploadMessage ? <p className={styles.rag__success}>{uploadMessage}</p> : null}

          <h2 className={styles.rag__sideTitle}>Your documents</h2>

          {isLoading ? (
            <div className={`${ui.pageStates__message} ${ui['pageStates__message--loading']}`} role="status">
              Loading documents…
            </div>
          ) : null}

          {!isLoading && listError ? (
            <div className={`${ui.pageStates__message} ${ui['pageStates__message--error']}`} role="alert">
              {listError}
            </div>
          ) : null}

          {!isLoading && !listError && documents.length === 0 ? (
            <div className={`${ui.pageStates__message} ${ui['pageStates__message--empty']}`}>
              <p>No documents yet. Upload a PDF to get started.</p>
            </div>
          ) : null}

          {!isLoading && !listError && documents.length > 0 ? (
            <ul className={styles.rag__list}>
              {documents.map((doc) => (
                <li key={doc.documentId}>
                  <button
                    type="button"
                    className={`${styles.rag__item} ${doc.documentId === selectedId ? styles['rag__item--active'] : ''}`}
                    onClick={() => selectDocument(doc.documentId)}
                  >
                    <FileText size={16} aria-hidden />
                    <span className={styles.rag__itemTitle}>{doc.title}</span>
                    <span className={`${styles.rag__badge} ${styles[`rag__badge--${doc.status}`] || ''}`}>
                      {String(doc.status || 'unknown').toUpperCase()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>

        <section className={styles.rag__panel}>
          {!selectedDoc ? (
            <div className={styles.rag__placeholder}>
              Choose a document from the library to ask questions, search it, or preview the PDF.
            </div>
          ) : (
            <>
              <h2 className={styles.rag__panelTitle}>{selectedDoc.title}</h2>
              {!isReady ? (
                <p className={styles.rag__hintWarn}>
                  This document is {selectedDoc.status}. Ask and search unlock when it is READY.
                </p>
              ) : null}

              <div className={styles.rag__tabs} role="tablist">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`${styles.rag__tab} ${activeTab === tab.id ? styles['rag__tab--active'] : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'ask' ? (
                <div className={styles.rag__tabBody}>
                  <form className={styles.rag__form} onSubmit={handleAsk}>
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question about this document…"
                      rows={3}
                      maxLength={MAX_QUESTION_LENGTH}
                      className={styles.rag__textarea}
                      disabled={!isReady || isAsking}
                    />
                    <button
                      type="submit"
                      className={styles.rag__primaryBtn}
                      disabled={!isReady || isAsking || !question.trim()}
                    >
                      <Send size={16} aria-hidden />
                      {isAsking ? 'Thinking…' : 'Ask'}
                    </button>
                  </form>
                  {askError ? <p className={styles.rag__error} role="alert">{askError}</p> : null}
                  {askResult ? <RagAnswerBody answer={askResult.answer} citations={askResult.citations} /> : null}
                </div>
              ) : null}

              {activeTab === 'search' ? (
                <div className={styles.rag__tabBody}>
                  <form className={styles.rag__form} onSubmit={handleSearch}>
                    <input
                      type="search"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Search by meaning inside this document…"
                      className={styles.rag__input}
                      disabled={!isReady || isSearching}
                    />
                    <button
                      type="submit"
                      className={styles.rag__primaryBtn}
                      disabled={!isReady || isSearching || !searchText.trim()}
                    >
                      <Search size={16} aria-hidden />
                      {isSearching ? 'Searching…' : 'Search'}
                    </button>
                  </form>
                  {searchError ? <p className={styles.rag__error} role="alert">{searchError}</p> : null}
                  {searchResults && searchResults.length === 0 ? (
                    <p className={styles.rag__hint}>No passages matched closely enough.</p>
                  ) : null}
                  {searchResults && searchResults.length > 0 ? (
                    <ul className={styles.rag__results}>
                      {searchResults.map((item) => (
                        <li key={item.chunkId} className={styles.rag__result}>
                          <div className={styles.rag__resultMeta}>
                            <span>Chunk {item.chunkId}</span>
                            <span>{Math.round(item.score * 100)}% match</span>
                          </div>
                          <p className={styles.rag__resultText}>{item.excerpt}</p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {activeTab === 'preview' ? (
                <div className={styles.rag__tabBody}>
                  {previewLoading ? <p className={styles.rag__hint}>Loading PDF…</p> : null}
                  {previewError ? <p className={styles.rag__error} role="alert">{previewError}</p> : null}
                  {previewUrl ? (
                    <iframe title={`${selectedDoc.title} preview`} src={previewUrl} className={styles.rag__preview} />
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
