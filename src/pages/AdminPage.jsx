// Admin wrapper — edits the shared Supabase catalog via QuestionLogger.
import React, { useState, useRef } from 'react';
import QuestionLogger from './QuestionLogger';
import AbuseReports from '../components/account/AbuseReports';
import { useGlobalCatalogQuestions } from '../hooks/useCatalogGlobal';

const AdminPage = () => {
  const { data: catalog, loading, addQuestions, updateQuestion, deleteQuestion, bulkDeleteQuestions } =
    useGlobalCatalogQuestions({ useSupabaseCatalog: true, enableRealtime: true });

  const [searchTerm, setSearchTerm] = useState('');
  const recentlyAddedRef = useRef(new Set());

  const catalogArray = Array.isArray(catalog) ? catalog : [];

  // Skip empty placeholder rows and duplicates already in the catalog or just pasted.
  const handleAddCatalogQuestion = async (newQuestion) => {
    const incoming = Array.isArray(newQuestion) ? newQuestion : [newQuestion];

    const isHiddenQuestion = (question) => {
      if (!question.section || !question.domain || !question.questionType) {
        return false;
      }
      const passageTextEmpty = !question.passageText || String(question.passageText).trim() === '';
      const passageImageEmpty = !question.passageImage;
      const questionTextEmpty = !question.questionText || String(question.questionText).trim() === '';
      const explanationEmpty = !question.explanation || String(question.explanation).trim() === '';
      const answerChoicesEmpty =
        !question.answerChoices ||
        Object.values(question.answerChoices).every((choice) => !choice || String(choice).trim() === '');
      return passageTextEmpty && passageImageEmpty && questionTextEmpty && explanationEmpty && answerChoicesEmpty;
    };

    const isSameQuestion = (a, b) => {
      const aIsHidden = isHiddenQuestion(a);
      const bIsHidden = isHiddenQuestion(b);
      if (aIsHidden && bIsHidden) return false;
      const basicFieldsMatch =
        (a.section || '') === (b.section || '') &&
        (a.domain || '') === (b.domain || '') &&
        (a.questionType || '') === (b.questionType || '') &&
        (a.passageText || '') === (b.passageText || '') &&
        (a.questionText || '') === (b.questionText || '') &&
        (a.correctAnswer || '') === (b.correctAnswer || '') &&
        (a.explanation || '') === (b.explanation || '') &&
        (a.difficulty || '') === (b.difficulty || '') &&
        (a.passageImage || '') === (b.passageImage || '');
      const aChoices = a.answerChoices || {};
      const bChoices = b.answerChoices || {};
      const answerChoicesMatch =
        (aChoices.A || '') === (bChoices.A || '') &&
        (aChoices.B || '') === (bChoices.B || '') &&
        (aChoices.C || '') === (bChoices.C || '') &&
        (aChoices.D || '') === (bChoices.D || '');
      return basicFieldsMatch && answerChoicesMatch;
    };

    const dedupedIncoming = [];
    const seenSignatures = new Set();
    const signatureFor = (q) =>
      JSON.stringify({
        section: (q.section || '').trim(),
        domain: (q.domain || '').trim(),
        questionType: (q.questionType || '').trim(),
        passageText: (q.passageText || '').trim(),
        questionText: (q.questionText || '').trim(),
        explanation: (q.explanation || '').trim(),
        difficulty: (q.difficulty || '').trim(),
        correctAnswer: (q.correctAnswer || '').trim(),
        A: (q.answerChoices?.A || '').trim(),
        B: (q.answerChoices?.B || '').trim(),
        C: (q.answerChoices?.C || '').trim(),
        D: (q.answerChoices?.D || '').trim(),
      });
    incoming.forEach((q) => {
      const sig = signatureFor(q);
      if (recentlyAddedRef.current.has(sig)) return;
      if (!seenSignatures.has(sig) && !catalogArray.some((exQ) => signatureFor(exQ) === sig)) {
        seenSignatures.add(sig);
        dedupedIncoming.push(q);
      }
    });

    if (dedupedIncoming.length === 0) {
      return;
    }

    const nowIso = new Date().toISOString();
    const questionsWithIds = dedupedIncoming.map((q, index) => ({
      ...q,
      id: `catalog-${Date.now()}-${Math.floor(Math.random() * 1000000)}-${index}`,
      createdAt: nowIso,
      lastUpdated: nowIso,
    }));

    const ok = await addQuestions(questionsWithIds);
    if (!ok) {
      alert('Failed to add to catalog. Ensure DB table and permissions exist.');
      return;
    }

    questionsWithIds.forEach((q) => {
      const sig = signatureFor(q);
      recentlyAddedRef.current.add(sig);
      setTimeout(() => {
        recentlyAddedRef.current.delete(sig);
      }, 30000);
    });
  };

  const handleUpdateCatalogQuestion = async (questionId, updatedQuestion) => {
    const ok = await updateQuestion(questionId, updatedQuestion);
    if (!ok) alert('Failed to update catalog question.');
  };

  const handleDeleteCatalogQuestion = async (questionId) => {
    const ok = await deleteQuestion(questionId);
    if (!ok) alert('Failed to delete from catalog.');
  };

  const handleBulkDeleteCatalogQuestions = async (questionIds) => {
    const ok = await bulkDeleteQuestions(questionIds);
    if (!ok) alert('Failed to bulk delete from catalog.');
  };

  return (
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--paper)' }}>
      <div className="relative z-10 h-full flex flex-col flex-1 overflow-auto">
        <AbuseReports />
        <QuestionLogger
          questions={catalogArray}
          loading={loading}
          onAddQuestion={handleAddCatalogQuestion}
          onUpdateQuestion={handleUpdateCatalogQuestion}
          onDeleteQuestion={handleDeleteCatalogQuestion}
          onBulkDeleteQuestions={handleBulkDeleteCatalogQuestions}
          headerTitle={'Create Global Question'}
          headerSubtitle={'Changes here update the global catalog for all users'}
          listTitle="Global Question Bank"
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          hideSearchTips={true}
          enableCopyId={true}
          isGlobalCatalog={true}
        />
      </div>
    </div>
  );
};

export default AdminPage;
