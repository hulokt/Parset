import React, { useMemo, useState, useEffect } from 'react';
import { useGlobalCatalogQuestions } from '../hooks/useCatalogGlobal';
import { useDarkMode } from '../contexts/DarkModeContext';
import Fuse from 'fuse.js/dist/fuse.esm.js';
import { stripHtmlTags } from '../lib/utils';
import NewtonsCradle from './ui/NewtonsCradle';
import { normalizeQuestionForSearch } from '../lib/dataAccess/relationalMappers';

const QuestionBank = () => {
  // Helper function to clean answer choices that start with letter prefixes
  const cleanAnswerChoice = (choice) => {
    if (!choice || typeof choice !== 'string') return choice;
    
    // Remove common letter prefixes like "A)", "b)", "c)", "d)" from the beginning of choices
    const cleaned = choice.replace(/^[A-Da-d]\)\s*/, '');
    return cleaned;
  };

  const { data: catalog, loading } = useGlobalCatalogQuestions();
  const { isDarkMode } = useDarkMode();
  const [search, setSearch] = useState('');
  const [section, setSection] = useState('All');
  const [domain, setDomain] = useState('All');
  const [questionType, setQuestionType] = useState('All');
  const [difficulty, setDifficulty] = useState('All');

  const questions = Array.isArray(catalog) ? catalog : [];

  const filtered = useMemo(() => {
    let arr = questions;
    if (section !== 'All') arr = arr.filter(q => q.section === section);
    if (domain !== 'All') arr = arr.filter(q => q.domain === domain);
    if (questionType !== 'All') arr = arr.filter(q => q.questionType === questionType);
    if (difficulty !== 'All') arr = arr.filter(q => q.difficulty === difficulty);
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      
      // Special syntax for "con:" - find all questions with "con:" anywhere
      if (searchLower === 'con:') {
        return arr.filter(question => {
          const questionText = (question.questionText || '').toLowerCase();
          const explanation = (question.explanation || '').toLowerCase();
          return questionText.includes('con:') || explanation.includes('con:');
        });
      }
      
      // Special syntax for "con:" followed by answer choice
      const conMatch = searchLower.match(/^con:\s*([abcd])$/i);
      if (conMatch) {
        const answerChoice = conMatch[1].toLowerCase();
        return arr.filter(question => {
          const questionText = (question.questionText || '').toLowerCase();
          const explanation = (question.explanation || '').toLowerCase();
          return (questionText.includes(`con:${answerChoice}`) || questionText.includes(`con: ${answerChoice}`)) ||
                 (explanation.includes(`con:${answerChoice}`) || explanation.includes(`con: ${answerChoice}`));
        });
      }

      // SAT / College Board item id (paste "87aa7bab" or "Question ID: 87aa7bab", comma-separated ok)
      const bankRaw = search
        .trim()
        .replace(/^question\s*id\s*:\s*/i, '')
        .trim();
      const bankTokens = bankRaw.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
      const isBankIdToken = (t) => {
        if (t.length < 6 || t.length > 32) return false;
        if (!/^[a-z0-9]+$/i.test(t)) return false;
        if (/^[a-f0-9]{8,32}$/i.test(t)) return true;
        return /\d/.test(t);
      };
      const looksLikeBankItemIds =
        bankTokens.length > 0 && bankTokens.every(isBankIdToken);
      if (looksLikeBankItemIds) {
        const needles = bankTokens.map((t) => t.toLowerCase());
        return arr.filter((question) => {
          const bid = String(
            question.questionBankItemId ?? question.question_bank_item_id ?? ''
          ).toLowerCase();
          if (!bid) return false;
          return needles.some((n) => bid === n || bid.includes(n));
        });
      }
      
      // Advanced fuzzy search with comprehensive data coverage
      const searchable = arr.map((question) => ({
        original: question,
        search: normalizeQuestionForSearch(question)
      }));
      const fuse = new Fuse(searchable, {
        includeScore: true,
        threshold: 0.42,
        ignoreLocation: true,
        minMatchCharLength: 2,
        shouldSort: true,
        keys: [
          { name: 'search.questionBankItemId', weight: 0.45 },
          { name: 'search.section', weight: 0.1 },
          { name: 'search.domain', weight: 0.18 },
          { name: 'search.questionType', weight: 0.14 },
          { name: 'search.difficulty', weight: 0.06 },
          { name: 'search.questionText', weight: 0.38 },
          { name: 'search.passageText', weight: 0.26 },
          { name: 'search.answerChoicesText', weight: 0.18 },
          { name: 'search.explanation', weight: 0.12 },
          { name: 'search.correctAnswer', weight: 0.04 }
        ]
      });
      
      const results = fuse.search(search);
      return results.map(r => r.item.original);
    }
    return arr;
  }, [questions, section, domain, questionType, difficulty, search]);

  const distinct = (key) => ['All', ...Array.from(new Set(questions.map(q => q[key]).filter(Boolean)))];

  const difficultyBadge = (d) => {
    if (!d) return null;
    const map = {
      Easy:   'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/25',
      Medium: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/25',
      Hard:   'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/25',
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${map[d] || 'bg-gray-100 dark:bg-white/8 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/12'}`}>
        {d}
      </span>
    );
  };

  const selectClass = "h-9 px-3 text-[13px] rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 dark:focus:border-blue-400 transition-all w-full";

  return (
    <div className="h-full overflow-hidden flex flex-col bg-[#f6f8fb] dark:bg-[#0b1120]">
      {/* Page header */}
      <div className="bg-white dark:bg-[#0e1729] border-b border-gray-200/70 dark:border-white/8 px-6 py-4 flex-shrink-0">
        <h1 className="text-[17px] font-bold text-gray-900 dark:text-white tracking-tight">Question Bank</h1>
        <p className="text-[13px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed">
          Browse SAT-style questions. Answered incorrectly? It gets added to your Wrong Log automatically.
        </p>
      </div>

      {/* Filter bar */}
      <div className="bg-white dark:bg-[#0e1729] border-b border-gray-200/70 dark:border-white/8 px-6 py-3 flex-shrink-0">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search text, or paste SAT question ID (e.g. 87aa7bab)…"
              className="w-full h-9 pl-9 pr-4 text-[13px] rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 dark:focus:border-blue-400 transition-all"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {/* Filters */}
          <div className="flex gap-2 flex-shrink-0">
            <select value={section} onChange={e => { setSection(e.target.value); setDomain('All'); setQuestionType('All'); }} className={selectClass}>
              {distinct('section').map(v => <option key={v} value={v}>{v === 'All' ? 'All Sections' : v}</option>)}
            </select>
            <select value={domain} onChange={e => setDomain(e.target.value)} className={selectClass}>
              {distinct('domain').map(v => <option key={v} value={v}>{v === 'All' ? 'All Domains' : v}</option>)}
            </select>
            <select value={questionType} onChange={e => setQuestionType(e.target.value)} className={selectClass}>
              {distinct('questionType').map(v => <option key={v} value={v}>{v === 'All' ? 'All Types' : v}</option>)}
            </select>
            <select value={difficulty} onChange={e => setDifficulty(e.target.value)} className={selectClass}>
              {distinct('difficulty').map(v => <option key={v} value={v}>{v === 'All' ? 'All Difficulties' : v}</option>)}
            </select>
          </div>
        </div>
        {/* Count + reset */}
        <div className="flex items-center justify-between mt-2.5">
          <span className="text-[12px] text-gray-400 dark:text-slate-500">
            {loading ? 'Loading…' : `${filtered.length} question${filtered.length !== 1 ? 's' : ''} found`}
          </span>
          {(search || section !== 'All' || domain !== 'All' || questionType !== 'All' || difficulty !== 'All') && (
            <button
              onClick={() => { setSearch(''); setSection('All'); setDomain('All'); setQuestionType('All'); setDifficulty('All'); }}
              className="text-[12px] text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <NewtonsCradle size="md" text="Loading questions…" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-white/8 flex items-center justify-center mb-3">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-[14px] font-medium text-gray-700 dark:text-gray-300">No questions match your filters</p>
            <p className="text-[13px] text-gray-400 dark:text-gray-500 mt-1">Try adjusting the search or filter criteria</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filtered.map(q => (
              <li key={q.id} className="group bg-white dark:bg-[#0e1729] rounded-2xl border border-gray-200/70 dark:border-white/8 hover:border-gray-300 dark:hover:border-white/14 hover:shadow-sm dark:hover:shadow-none transition-all duration-150 overflow-hidden">
                <div className="px-5 py-4">
                  {/* Top row: metadata badges */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {(q.questionBankItemId || q.question_bank_item_id) && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-violet-50 dark:bg-violet-500/10 text-violet-800 dark:text-violet-200 border border-violet-200 dark:border-violet-500/30" title="College Board question ID">
                        ID {q.questionBankItemId || q.question_bank_item_id}
                      </span>
                    )}
                    {q.section && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/25">
                        {q.section}
                      </span>
                    )}
                    {q.domain && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                        {q.domain}
                      </span>
                    )}
                    {q.questionType && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                        {q.questionType}
                      </span>
                    )}
                    {difficultyBadge(q.difficulty)}
                  </div>

                  {/* Question text */}
                  <p className="text-[14px] font-medium text-gray-900 dark:text-white leading-snug">
                    {q.questionText
                      ? stripHtmlTags(q.questionText)
                      : (stripHtmlTags(q.passageText || '').slice(0, 140) + (q.passageText && stripHtmlTags(q.passageText).length > 140 ? '…' : ''))}
                  </p>

                  {/* Answer choices */}
                  {Object.values(q.answerChoices || {}).some(Boolean) && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {['A', 'B', 'C', 'D'].map(letter =>
                        q.answerChoices?.[letter] ? (
                          <div
                            key={letter}
                            className={`flex items-start gap-2.5 px-3 py-2 rounded-xl text-[13px] border ${
                              q.correctAnswer === letter
                                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                                : 'bg-gray-50 dark:bg-white/[0.03] border-gray-200 dark:border-white/8 text-gray-700 dark:text-gray-300'
                            }`}
                          >
                            <span className={`font-bold flex-shrink-0 ${q.correctAnswer === letter ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-gray-500'}`}>
                              {letter}.
                            </span>
                            <span className="leading-snug">{cleanAnswerChoice(q.answerChoices[letter])}</span>
                            {q.correctAnswer === letter && (
                              <svg className="ml-auto flex-shrink-0 w-3.5 h-3.5 text-emerald-500 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default QuestionBank;




