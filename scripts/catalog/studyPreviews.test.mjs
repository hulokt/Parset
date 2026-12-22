import { expect, test } from 'vitest'
import { createStudyPreview } from './studyPreviews.mjs'
import { sanitizeQuestionHtml } from '../../src/lib/sanitizeQuestionHtml'

test('keeps equations and identifies diagrams without embedding them', () => {
  const preview = createStudyPreview({
    passageText: '<figure><img src="triangle.png" alt="Triangle"></figure>Given <math alttext="x squared"><msup><mi>x</mi><mn>2</mn></msup></math> = 9.',
    questionText: 'What is <math><mi>x</mi></math>?',
  })

  expect(preview.visual).toBe(true)
  expect(preview.html).toBe('Given <math alttext="x squared"><msup><mi>x</mi><mn>2</mn></msup></math> = 9. What is <math><mi>x</mi></math>?')
})

test('keeps the line for a blank and drops the spoken word', () => {
  const preview = createStudyPreview({ passageText: '<p>She was <span aria-hidden="true">______</span><span class="sr-only">blank</span>, but left.</p>', questionText: '' })
  expect(preview.html).toBe('She was ______, but left.')
})

test('starts a reading excerpt at the beginning of its passage', () => {
  const preview = createStudyPreview({
    passageText: '<p>Dr. J. Doe studied <em>Spinosaurus aegyptiacus</em>. Her findings were published in 2020.</p>',
    questionText: '<p>Which finding best supports the conclusion?</p>',
  })

  expect(preview.html).toBe('Dr. J. Doe studied Spinosaurus aegyptiacus. Her findings were published in 2020. Which finding best supports the conclusion?')
  expect(preview.visual).toBe(false)
})

test('excludes scripts, hidden text and unsafe MathML attributes', () => {
  const preview = createStudyPreview({
    questionText: '<script>unwanted</script><span aria-hidden="true">duplicate</span><math onclick="unwanted()"><semantics><mi>x</mi><annotation>duplicate</annotation></semantics></math>',
  })

  expect(preview.html).toBe('<math><mi>x</mi></math>')
})

test('renders delimiters and separators from legacy MathML', () => {
  const source = '<math><mi>f</mi><mfenced><mi>x</mi></mfenced><mfenced open="[" close="]" separators=";"><mi>a</mi><mi>b</mi></mfenced></math>'
  const preview = createStudyPreview({ questionText: source })

  expect(sanitizeQuestionHtml(preview.html)).toBe('<math><mi>f</mi><mrow><mo>(</mo><mi>x</mi><mo>)</mo></mrow><mrow><mo>[</mo><mi>a</mi><mo>;</mo><mi>b</mi><mo>]</mo></mrow></math>')
})
