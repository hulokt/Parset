// Tutorials inside the app. The public pages at /tutorials show the same thing to visitors.
import { useParams, useSearchParams, Navigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { useAuth } from '../contexts/AuthContext';
import { useStudyStore } from '../features/study/studyStore';
import { tutorial } from '../features/tutorials/catalog';
import Learn from '../features/tutorials/Learn';

export default function LearnPage() {
  const { id } = useParams(), [query] = useSearchParams(), { user } = useAuth();
  useStudyStore(user?.id); // what was watched on another device comes with the study settings
  if (id && !tutorial(id)) return <Navigate to={routes.learn} replace />;
  return <div className="ps-page"><Learn id={id} base={routes.learn} start={Number(query.get('at')) || 0} finish={{ to: routes.today, label: 'Go to Home' }} /></div>;
}
