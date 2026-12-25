import { Composition, staticFile } from 'remotion';
import { FPS } from '../../../src/time';
import { Scene } from './Scene';
import { Thumbnail } from './Thumbnail';

// One scene is one folder in work/scenes, chosen with --public-dir. The assembler joins them and adds the sound.
const read = async () => { const data = await (await fetch(staticFile('data.json'))).json(); return { props: { data }, durationInFrames: Math.ceil(data.seconds * FPS), defaultOutName: data.id }; };
export const Root = () => <>
  <Composition id="Thumbnail" component={Thumbnail} width={1920} height={1080} fps={FPS} durationInFrames={1} />
  <Composition id="Scene" component={Scene} width={1920} height={1080} fps={FPS} durationInFrames={FPS} defaultProps={{ data: null }} calculateMetadata={read} />
</>;
