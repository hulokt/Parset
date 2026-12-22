// The corner of a question sheet, so each drill card shows the kind of question it holds.
const Sheet = ({ place, number, topic, children }) => <div className="drill-sheet" data-place={place}><header><b>{number}</b>{topic}</header>{children}</div>;
const Choices = ({ items }) => <ol>{items.map((item, index) => <li key={item}><i>{String.fromCharCode(65 + index)}</i>{item}</li>)}</ol>;

export default function DrillPreview({ kind }) {
  return <div className="drill-preview" aria-hidden="true">{kind === 'reading' ? <Sheet number="4" topic="Transitions"><p>The survey was small. <u /> its results held up in every later study.</p><Choices items={['For example,', 'Even so,', 'Similarly,']} /></Sheet>
    : kind === 'math' ? <Sheet number="7" topic="Linear equations"><p>If 3<em>x</em> + 7 = 22, what is the value of 6<em>x</em> − 4?</p><Choices items={['5', '15', '26']} /></Sheet>
      : <><Sheet place="back" number="4" topic="Transitions"><p>The survey was small. <u /> its results held up in every later study.</p></Sheet><Sheet place="front" number="7" topic="Linear equations"><p>If 3<em>x</em> + 7 = 22, what is the value of 6<em>x</em> − 4?</p></Sheet></>}</div>;
}
