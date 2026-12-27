/** Builds the .vsix. The Marketplace loads the README images from the public repository, so they are not packaged. */
import { readFileSync } from 'node:fs';
import { createVSIX } from '@vscode/vsce';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
await createVSIX({ packagePath: `salchicha-rpg-${version}.vsix`, dependencies: false });
