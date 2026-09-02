import { Composition, staticFile } from "remotion";
import { Lezione, LezioneProps } from "./Video";

/* Nessun file condiviso (niente più remotion/src/timeline.json / visuals.json / public/audio.wav
   sovrascritti a ogni render): ogni composizione carica i propri dati dal proprio <id> via
   fetch(staticFile(...)) — l'unico meccanismo di data-loading dinamico supportato sia in
   Remotion Studio (browser) sia nel render (niente accesso diretto a "fs" nel bundle).
   Convenzione: per la lezione <id> servono in remotion/public/:
     <id>.wav · <id>.timeline.json · <id>.visuals.json
   Nomi univoci per lezione = nessuna corsa critica tra render/agenti in parallelo su
   lezioni diverse (a differenza del vecchio audio.wav/timeline.json condivisi). */

const loadData = async (id: string): Promise<Omit<LezioneProps, "id">> => {
  const timelineRes = await fetch(staticFile(`${id}.timeline.json`));
  const timeline = await timelineRes.json();
  const visualsRes = await fetch(staticFile(`${id}.visuals.json`));
  const visuals = visualsRes.ok ? await visualsRes.json() : { visuals: [] };
  return { timeline, visuals };
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Lezione"
      component={Lezione}
      fps={30}
      width={1920}
      height={1080}
      durationInFrames={30}
      defaultProps={{ id: "example" } as LezioneProps}
      calculateMetadata={async ({ props }) => {
        const { timeline, visuals } = await loadData(props.id);
        const fps = timeline.fps || 30;
        const durationInFrames = Math.max(1, Math.ceil(timeline.total * fps) + Math.round(fps * 0.6));
        return { durationInFrames, fps, props: { ...props, timeline, visuals } };
      }}
    />
  );
};
