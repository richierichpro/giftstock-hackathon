/** The marigold gift box from the Claim design. The lid floats unless reduced motion is on. */
export function GiftBox() {
  return (
    <div aria-hidden="true" className="relative h-[210px] w-[220px]">
      <div className="absolute top-[92px] left-[14px] h-[118px] w-[192px] rounded-[14px] bg-marigold" />
      <div className="absolute top-[92px] left-[96px] h-[118px] w-[28px] bg-white" />
      <div className="gs-lid absolute top-0 left-0 h-24 w-[220px]">
        <div className="absolute top-[54px] left-0 h-10 w-[220px] rounded-xl bg-marigold-dark" />
        <div className="absolute top-[54px] left-[96px] h-10 w-[28px] bg-white" />
        <div className="absolute top-[14px] left-[60px] h-9 w-12 -rotate-[18deg] rounded-[24px_24px_6px_24px] border-8 border-white" />
        <div className="absolute top-[14px] left-[112px] h-9 w-12 rotate-[18deg] rounded-[24px_24px_24px_6px] border-8 border-white" />
        <div className="absolute top-9 left-[98px] h-[22px] w-6 rounded-md bg-white" />
      </div>
    </div>
  );
}
