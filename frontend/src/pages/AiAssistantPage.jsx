import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Sparkles,
  Send,
  FileText,
  RefreshCw,
  BookOpen,
  ScanText,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { aiApi, documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { FileIcon } from '../components/common/FileIcon';
import { Badge, Spinner } from '../components/common/UI';

const QUICK_PROMPTS = [
  'What is this document about?',
  'Summarize the important points.',
  'Find the mentioned deadlines.',
  'Explain this document in simple language.',
];

export const AiAssistantPage = () => {
  const { toast } = useToast();
  const { refreshTick, openPreview } = useOutletContext();
  const chatEndRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('all');
  const [aiStatus, setAiStatus] = useState(null);
  const [panelTab, setPanelTab] = useState('chat'); // chat | summary | related

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! Select a specific document (or keep "All Accessible Documents") and ask me anything. I retrieve the most relevant sections using RAG and cite exact sources.',
      citations: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [summary, setSummary] = useState(null);
  const [summaryLength, setSummaryLength] = useState('medium');
  const [summarizing, setSummarizing] = useState(false);
  const [related, setRelated] = useState([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [docsRes, statusRes] = await Promise.all([
        documentsApi.list({ limit: 100 }),
        aiApi.status(),
      ]);
      const docs = docsRes.data.documents || [];
      setDocuments(docs);
      setAiStatus(statusRes.data.ai);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    setSummary(null);
    setRelated([]);
    if (selectedDocId !== 'all') {
      const found = documents.find((d) => d._id === selectedDocId);
      if (found?.summary?.generatedAt) setSummary(found.summary);
      if (panelTab === 'related') {
        fetchRelated(selectedDocId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDocId]);

  const selectedDoc = documents.find((d) => d._id === selectedDocId) || null;

  const sendQuestion = async (questionText) => {
    const q = (questionText || input).trim();
    if (!q || sending) return;

    const userMsg = { role: 'user', content: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setPanelTab('chat');

    try {
      const { data } = await aiApi.chat({
        question: q,
        documentId: selectedDocId,
        history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          citations: data.citations || [],
          provider: data.provider,
        },
      ]);
    } catch (err) {
      toast.error(getErrorMessage(err, 'AI query failed.'));
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I ran into an error analyzing that document. Please try again.',
          citations: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSummarize = async (regenerate = false) => {
    if (selectedDocId === 'all') {
      toast.info('Please select a specific document to summarize.');
      return;
    }
    setSummarizing(true);
    setPanelTab('summary');
    try {
      const { data } = await aiApi.summarize(selectedDocId, regenerate);
      setSummary(data.summary);
      toast.success(data.cached ? 'Loaded saved summary.' : 'Summary generated!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSummarizing(false);
    }
  };

  const fetchRelated = async (docId) => {
    if (!docId || docId === 'all') return;
    setLoadingRelated(true);
    try {
      const { data } = await aiApi.related(docId);
      setRelated(data.related || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingRelated(false);
    }
  };

  const handleRunOcr = async () => {
    if (!selectedDoc) return;
    setOcrRunning(true);
    try {
      const { data } = await aiApi.runOcr(selectedDoc._id);
      toast.success(data.message || 'Text extraction completed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setOcrRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand-500" /> AI Document Assistant
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            RAG question answering, multi-length summaries, OCR extraction, and related document discovery.
          </p>
        </div>
        {aiStatus && (
          <Badge variant={aiStatus.mode === 'cloud-llm' ? 'success' : 'brand'} className="self-start sm:self-auto px-3 py-1">
            Engine: {aiStatus.provider} ({aiStatus.mode === 'cloud-llm' ? 'Cloud LLM' : 'Local Fallback RAG'})
          </Badge>
        )}
      </div>

      {aiStatus?.mode === 'local-fallback' && (
        <div className="rounded-xl border border-brand-200/80 dark:border-brand-800/60 bg-brand-50/60 dark:bg-brand-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-brand-800 dark:text-brand-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Running built-in extractive RAG &amp; summarization engine (no external API key required).
            Add <code className="font-mono font-semibold">GEMINI_API_KEY</code> or{' '}
            <code className="font-mono font-semibold">OPENAI_API_KEY</code> in{' '}
            <code className="font-mono">backend/.env</code> to enable generative LLM responses.
          </span>
        </div>
      )}

      {/* Workspace split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Document Selector */}
        <div className="lg:col-span-4 card p-4 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Select Context
          </h2>

          <button
            onClick={() => setSelectedDocId('all')}
            className={`w-full p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
              selectedDocId === 'all'
                ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/15'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                All Accessible Documents
              </p>
              <p className="text-[11px] text-slate-500">{documents.length} file(s) available</p>
            </div>
          </button>

          <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
            {documents.map((doc) => (
              <button
                key={doc._id}
                onClick={() => setSelectedDocId(doc._id)}
                className={`w-full p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  selectedDocId === doc._id
                    ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/15'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                    {doc.title}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {doc.extension?.toUpperCase()}
                    {doc.ocrUsed ? ' · OCR' : ''}
                    {doc.summary?.generatedAt ? ' · Summarized' : ''}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {selectedDoc && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
              <button
                onClick={() => handleSummarize(false)}
                disabled={summarizing}
                className="btn-primary text-xs w-full"
              >
                {summarizing ? <Spinner className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                Summarize Selected
              </button>
              <button
                onClick={handleRunOcr}
                disabled={ocrRunning}
                className="btn-secondary text-xs w-full"
              >
                {ocrRunning ? <Spinner className="w-3.5 h-3.5" /> : <ScanText className="w-3.5 h-3.5" />}
                Re-extract Text / OCR
              </button>
            </div>
          )}
        </div>

        {/* Main Chat / Summary / Related Panel */}
        <div className="lg:col-span-8 card flex flex-col min-h-[560px] max-h-[700px] overflow-hidden">
          {/* Panel tabs */}
          <div className="flex items-center justify-between px-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1">
              {[
                { id: 'chat', label: 'Chat (RAG)', icon: Sparkles },
                { id: 'summary', label: 'Summary', icon: BookOpen },
                { id: 'related', label: 'Related Docs', icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      setPanelTab(t.id);
                      if (t.id === 'summary' && selectedDocId !== 'all' && !summary && !summarizing) {
                        handleSummarize(false);
                      }
                      if (t.id === 'related' && selectedDocId !== 'all') {
                        fetchRelated(selectedDocId);
                      }
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-3 text-xs font-medium border-b-2 transition-colors ${
                      panelTab === t.id
                        ? 'border-brand-600 text-brand-700 dark:text-brand-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
            {selectedDoc && (
              <button
                onClick={() => openPreview(selectedDoc)}
                className="text-[11px] font-medium text-brand-600 dark:text-brand-400 hover:underline hidden sm:inline"
              >
                Open preview
              </button>
            )}
          </div>

          {/* Chat Tab */}
          {panelTab === 'chat' && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.content}</p>
                      {msg.citations?.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700 space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Sources ({msg.citations.length})
                          </p>
                          {msg.citations.slice(0, 3).map((c) => (
                            <div
                              key={c.id}
                              className="text-[11px] rounded-lg bg-white/80 dark:bg-slate-900/70 px-2.5 py-1.5 border border-slate-200/60 dark:border-slate-700/60"
                            >
                              <span className="font-semibold text-brand-600 dark:text-brand-400">
                                [{c.id}] {c.documentTitle}
                              </span>
                              <span className="text-slate-400"> · chunk #{c.chunkIndex + 1}</span>
                              <p className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {c.excerpt}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
                      <Spinner className="w-4 h-4 text-brand-600" />
                      Retrieving context &amp; generating answer...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick prompts + Input */}
              <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((p) => (
                    <button
                      key={p}
                      onClick={() => sendQuestion(p)}
                      disabled={sending}
                      className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendQuestion();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      selectedDoc
                        ? `Ask about "${selectedDoc.title}"...`
                        : 'Ask across all your documents...'
                    }
                    className="input flex-1 py-2.5"
                    disabled={sending}
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="btn-primary py-2.5 px-4"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          )}

          {/* Summary Tab */}
          {panelTab === 'summary' && (
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {selectedDocId === 'all' ? (
                <div className="text-center py-20 text-xs text-slate-500">
                  Select a specific document from the left panel to generate a short, medium, or detailed summary.
                </div>
              ) : summarizing ? (
                <div className="flex flex-col items-center justify-center py-20 gap-2 text-xs text-slate-500">
                  <Spinner className="w-6 h-6 text-brand-600" /> Generating summary...
                </div>
              ) : summary ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                      {['short', 'medium', 'detailed'].map((len) => (
                        <button
                          key={len}
                          onClick={() => setSummaryLength(len)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                            summaryLength === len
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-500'
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => handleSummarize(true)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                    </button>
                  </div>

                  <div className="rounded-xl border border-brand-200/70 dark:border-brand-800/60 bg-brand-50/40 dark:bg-brand-500/10 p-4">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                      {summary[summaryLength] || summary.medium}
                    </p>
                  </div>

                  {summary.keyPoints?.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Important Points
                      </h4>
                      <ul className="space-y-1.5">
                        {summary.keyPoints.map((pt, idx) => (
                          <li key={idx} className="text-xs sm:text-sm flex items-start gap-2 text-slate-700 dark:text-slate-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summary.keywords?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {summary.keywords.map((kw) => (
                        <Badge key={kw} variant="brand">#{kw}</Badge>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-20">
                  <button onClick={() => handleSummarize(false)} className="btn-primary">
                    <Sparkles className="w-4 h-4" /> Generate Summary
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Related Docs Tab */}
          {panelTab === 'related' && (
            <div className="p-5 overflow-y-auto flex-1">
              {selectedDocId === 'all' ? (
                <div className="text-center py-20 text-xs text-slate-500">
                  Select a document to discover semantically related files in your vault.
                </div>
              ) : loadingRelated ? (
                <div className="flex justify-center py-20">
                  <Spinner className="w-6 h-6 text-brand-600" />
                </div>
              ) : related.length === 0 ? (
                <div className="text-center py-20 text-xs text-slate-500">
                  No closely related documents found yet. Upload more documents to improve recommendations.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {related.map((doc) => (
                    <button
                      key={doc._id}
                      onClick={() => openPreview(doc)}
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {doc.title}
                          </p>
                          <p className="text-[11px] text-slate-500">{doc.folder?.name || 'Root'}</p>
                        </div>
                      </div>
                      <Badge variant="brand">{Math.round((doc.score || 0) * 100)}% similar</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
