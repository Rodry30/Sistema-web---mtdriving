import emblema from '../assets/emblema-mtdriving.png?inline';

export default function Marca() {
  return (
    <div className="inline-flex items-center gap-2.5 text-wine">
      <img src={emblema} alt="" width={40} height={40} className="size-10 shrink-0" />
      <span className="text-sm font-bold tracking-[0.07em]">MTDRIVING</span>
    </div>
  );
}

