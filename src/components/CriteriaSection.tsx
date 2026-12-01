export function CriteriaSection() {
  return (
    <section id="criteri" className="scroll-mt-20 border-t border-white/[0.08] bg-[#0D0D11]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-zinc-400 mb-2">
            Come si vota
          </p>
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-white"
            style={{ textWrap: 'balance' }}
          >
            Tre regole semplici per incoronare il numero uno
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-white/[0.08]">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              01. Scegli i tuoi 3 album
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Hai fino a tre preferenze da assegnare ai dischi in gara. Cambi idea? Puoi aggiornare i tuoi voti in qualsiasi momento.
            </p>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-white">
              02. La classifica vive in diretta
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Ogni clic aggiorna subito posizioni e percentuali per tutti gli ascoltatori collegati, senza dover ricaricare la pagina.
            </p>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-white">
              03. La tua voce conta
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Lascia un commento e una valutazione: a parità di voti prevale il disco più discusso e recensito dalla community.
            </p>
          </div>
        </div>
      </div>

      <footer className="border-t border-white/[0.08] bg-[#09090B]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <span>AOTY 2026 · Il Miglior Album dell’Anno</span>
          <span>Vota i tuoi preferiti e segui la classifica in diretta</span>
        </div>
      </footer>
    </section>
  );
}
