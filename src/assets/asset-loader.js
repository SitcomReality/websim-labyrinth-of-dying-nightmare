// Asset discovery and path utilities used by AssetManager
const CHARACTER_REPO_URL = 'https://dungcharepo.on.websim.com/';

export async function discoverAssetPaths(manifestModulePath = './asset-manifest.js') {
    if (discoverAssetPaths._cached) return discoverAssetPaths._cached;
    try {
        const mod = await import(manifestModulePath);
        const names = mod.ASSET_MANIFEST || [];
        const paths = [];
        for (const entry of names) {
            if (typeof entry === 'string') {
                paths.push(`/zassets/gltf/${entry}.gltf`);
            } else if (entry && typeof entry === 'object') {
                if (entry.path) paths.push(entry.path);
                else {
                    const dir = entry.dir ? `/zassets/gltf/${entry.dir}/` : `/zassets/gltf/`;
                    const ext = entry.ext || 'gltf';
                    const base = entry.basename || entry.name;
                    paths.push(`${dir}${base}.${ext}`);
                }
            }
        }
        const unique = Array.from(new Set(paths)).sort();
        discoverAssetPaths._cached = unique;
        return unique;
    } catch (e) {
        // Fallback: attempt directory listing (best-effort)
        try {
            const resp = await fetch('/zassets/gltf/');
            if (!resp.ok) throw new Error('Directory fetch failed');
            const text = await resp.text();
            const parser = new DOMParser();
            const doc = parser.parseFromString(text, 'text/html');
            const links = Array.from(doc.querySelectorAll('a'))
                .map(a => a.getAttribute('href'))
                .filter(Boolean)
                .filter(h => /\.(gltf)$/i.test(h))
                .map(h => h.startsWith('/') ? h : `/zassets/gltf/${h.replace(/^\.\//, '')}`);
            const uniqueLinks = Array.from(new Set(links)).sort();
            discoverAssetPaths._cached = uniqueLinks;
            return uniqueLinks;
        } catch (err) {
            console.warn('discoverAssetPaths: failed to discover assets.', err);
            discoverAssetPaths._cached = [];
            return [];
        }
    }
}

export function getFilenameFromPath(path) {
    const parts = path.split('/');
    const filename = parts[parts.length - 1];
    return filename.replace(/\.(gltf|glb)$/i, '');
}

export function mapFilenameToDisplayName(filename) {
    // Preserve canonical character GLB names
    const preserved = ['Barbarian', 'Knight', 'Mage', 'Rogue', 'Rogue_Hooded'];
    if (preserved.includes(filename)) return filename;
    return filename.replace(/_/g, ' ');
}