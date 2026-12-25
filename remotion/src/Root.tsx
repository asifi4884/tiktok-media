import { CalculateMetadataFunction, Composition } from "remotion";
import { NewsVideo, Props, totalFrames } from "./Video";
import { SlidesProps, SlidesVideo } from "./Slides";
import { EventsProps, EventsVideo } from "./Events";
import example from "../example_props.json";

const calc: CalculateMetadataFunction<Props> = ({ props }) => ({ durationInFrames: Math.max(1, totalFrames(props.tim)) });
const calcSlides: CalculateMetadataFunction<SlidesProps> = ({ props }) => ({ durationInFrames: Math.max(1, totalFrames(props.tim)) });

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="News" component={NewsVideo} fps={30} width={1080} height={1920} durationInFrames={300}
      defaultProps={example as unknown as Props} calculateMetadata={calc} />
    <Composition id="Slides" component={SlidesVideo} fps={30} width={1080} height={1920} durationInFrames={300}
      defaultProps={{ images: [], tim: [] } as SlidesProps} calculateMetadata={calcSlides} />
    <Composition id="Events" component={EventsVideo} fps={30} width={1080} height={1920} durationInFrames={300}
      defaultProps={{ spec: { scenes: [] }, tim: [] } as EventsProps}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, totalFrames(props.tim)) })} />
  </>
);
