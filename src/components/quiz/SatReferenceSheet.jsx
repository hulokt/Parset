import satReferenceSheetImg from '../../assets/sat-reference-sheet.png'

/** Official SAT Math reference sheet image (Bluebook). */
export default function SatReferenceSheet() {
  return (
    <div className="sat-reference-sheet h-full min-h-0 flex items-start justify-center bg-white p-2">
      <img
        src={satReferenceSheetImg}
        alt="SAT Math reference sheet"
        className="max-w-full h-auto object-contain select-none"
        draggable={false}
      />
    </div>
  )
}
