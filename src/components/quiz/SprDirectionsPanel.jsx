/**
 * SAT-style student-produced response directions (Bluebook).
 */
export default function SprDirectionsPanel({ compact = false }) {
  const fontSize = compact ? '0.8125rem' : '0.875rem'
  const titleSize = compact ? '1rem' : '1.0625rem'
  const tableSize = compact ? '0.6875rem' : '0.75rem'

  return (
    <div
      className="spr-directions-panel"
      style={{
        color: '#1a1a1a',
        fontFamily: 'var(--font-display), "Times New Roman", Times, serif',
        fontSize,
        lineHeight: 1.55,
      }}
    >
      <h2
        className="m-0 mb-4 font-bold"
        style={{ fontSize: titleSize, color: '#1a1a1a', lineHeight: 1.3 }}
      >
        Student-produced response directions
      </h2>

      <ul
        className="m-0 pl-5 space-y-2.5"
        style={{ listStyleType: 'disc', color: '#1a1a1a' }}
      >
        <li>
          If you find <strong>more than one correct answer</strong>, enter only one answer.
        </li>
        <li>
          You can enter up to <strong>5 characters</strong> for a <strong>positive</strong> answer and up to{' '}
          <strong>6 characters</strong> (including the negative sign) for a <strong>negative</strong> answer.
        </li>
        <li>
          If your answer is a <strong>fraction</strong> that doesn&apos;t fit in the provided space, enter the
          decimal equivalent.
        </li>
        <li>
          If your answer is a <strong>decimal</strong> that doesn&apos;t fit in the provided space, enter it by
          truncating or rounding at the fourth digit.
        </li>
        <li>
          If your answer is a <strong>mixed number</strong> (such as 3½), enter it as an improper fraction (7/2)
          or its decimal equivalent (3.5).
        </li>
        <li>
          Don&apos;t enter <strong>symbols</strong> such as a percent sign, comma, or dollar sign.
        </li>
      </ul>

      <div className="mt-5">
        <p
          className="m-0 mb-2 font-bold text-center"
          style={{ fontSize: titleSize, color: '#1a1a1a' }}
        >
          Examples
        </p>
        <div className="overflow-x-auto">
          <table
            className="w-full border-collapse"
            style={{
              fontSize: tableSize,
              fontFamily: 'ui-monospace, "Courier New", monospace',
              color: '#1a1a1a',
            }}
          >
            <thead>
              <tr>
                <th
                  className="font-bold text-left py-1.5 px-2"
                  style={{ border: '1px solid #1a1a1a' }}
                >
                  Answer
                </th>
                <th
                  className="font-bold text-left py-1.5 px-2"
                  style={{ border: '1px solid #1a1a1a' }}
                >
                  Acceptable ways to enter answer
                </th>
                <th
                  className="font-bold text-left py-1.5 px-2"
                  style={{ border: '1px solid #1a1a1a' }}
                >
                  Unacceptable: will NOT receive credit
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  3.5
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  3.5
                  <br />
                  3.50
                  <br />
                  7/2
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  31/2
                  <br />
                  3 1/2
                </td>
              </tr>
              <tr>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  ⅔
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  2/3
                  <br />
                  .6666
                  <br />
                  .6667
                  <br />
                  0.666
                  <br />
                  0.667
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  0.66
                  <br />
                  .66
                  <br />
                  0.67
                  <br />
                  .67
                </td>
              </tr>
              <tr>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  −⅓
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  -1/3
                  <br />
                  -.3333
                  <br />
                  -0.333
                </td>
                <td className="align-top py-2 px-2" style={{ border: '1px solid #1a1a1a' }}>
                  -.33
                  <br />
                  -0.33
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
