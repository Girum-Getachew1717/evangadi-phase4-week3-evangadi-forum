import { apiClient } from '../core/api.client.js'; 

const RAG_BASE = '/api/rag';

export const ragService = {
  // GET /api/rag/documents (list endpoint is on the T-24 backend branch)
  async listDocuments() {
    const { data } = await apiClient.get(`${RAG_BASE}/documents`);
    return Array.isArray(data?.data) ? data.data : [];
  },

  // POST /api/rag/documents (multipart, field name "file")
  async uploadDocument(file) {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post(`${RAG_BASE}/documents`, formData, {
      // Drop the default JSON header so the browser sets the multipart boundary
      headers: { 'Content-Type': undefined },
      timeout: 60000,
    });
    return data.data;
  },

  // POST /api/rag/documents/:documentId/query (backend reads body.question; validation reads body.query)
  async queryDocument(documentId, question) {
    const { data } = await apiClient.post(
      `${RAG_BASE}/documents/${documentId}/query`,
      { query: question, question },
    );
    return data.data;
  },

  // GET /api/rag/documents/:documentId/search?query=&k=  -> { results: [{ chunkId, chunkIndex, score, excerpt }] }
  async searchDocument(documentId, query, k = 5) {
    const { data } = await apiClient.get(`${RAG_BASE}/documents/${documentId}/search`, {
      params: { query, k },
    });
    return data.data;
  },

  // GET /api/rag/documents/:documentId/file -> PDF bytes. Returns a blob URL for <iframe>.
  // Caller must URL.revokeObjectURL() the result when done.
  async getDocumentFileUrl(documentId) {
    const response = await apiClient.get(`${RAG_BASE}/documents/${documentId}/file`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  },
};

export default ragService;
