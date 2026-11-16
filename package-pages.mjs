import {copyFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// Build the same standalone page used locally, then export only deployment files.
await import('./build.mjs');

const output=new URL('../略筮法-GitHub-Pages/',import.meta.url);
await mkdir(new URL('docs/',output),{recursive:true});
await mkdir(new URL('.github/workflows/',output),{recursive:true});
await copyFile(new URL('./dist/index.html',import.meta.url),new URL('docs/index.html',output));
await writeFile(new URL('docs/.nojekyll',output),'');
await copyFile(new URL('./github-pages/pages.yml',import.meta.url),new URL('.github/workflows/pages.yml',output));
await copyFile(new URL('./github-pages/README.md',import.meta.url),new URL('README.md',output));
console.log('Prepared GitHub Pages folder: '+fileURLToPath(output));
