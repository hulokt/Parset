-- Duplicate quiz numbers per user
select user_id, quiz_number, count(*)
from public.quizzes
where quiz_number is not null
group by user_id, quiz_number
having count(*) > 1
order by user_id, quiz_number;

-- Planned / in-progress quizzes missing questions
select
  q.id,
  q.user_id,
  q.quiz_number,
  q.status,
  q.total_questions,
  q.answered_count,
  count(qq.id) as quiz_question_count,
  q.created_at,
  q.updated_at
from public.quizzes q
left join public.quiz_questions qq on qq.quiz_id = q.id
where q.status in ('planned', 'in_progress')
group by q.id
having coalesce(q.total_questions, 0) = 0 or count(qq.id) = 0
order by q.updated_at desc;

-- total_questions mismatch vs quiz_questions count
select
  q.id,
  q.user_id,
  q.quiz_number,
  q.status,
  q.total_questions,
  count(qq.id) as quiz_question_count
from public.quizzes q
left join public.quiz_questions qq on qq.quiz_id = q.id
group by q.id
having coalesce(q.total_questions, 0) <> count(qq.id)
order by q.updated_at desc;
