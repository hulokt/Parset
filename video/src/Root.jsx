import { Composition, staticFile } from 'remotion';
import { FPS } from './time';
import { Tutorial } from './Tutorial';

// Each tutorial is one folder in work/, chosen with --public-dir, so one composition makes all of them.
const read = async ({ props }) => { const data = await (await fetch(staticFile('data.json'))).json(); return { props: { ...props, data }, durationInFrames: Math.ceil(data.seconds * FPS), defaultOutName: data.id }; };
export const Root = () =>
  <Composition id="Tutorial" component={Tutorial} width={1920} height={1080} fps={FPS} durationInFrames={FPS} defaultProps={{ captions: false }} calculateMetadata={read} />;
