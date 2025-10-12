// Category hierarchy and simple helpers for asset categorization
export const categoryHierarchy = [
    {
        name: 'Special Assets',
        subcategories: [
            { name: 'Lights', regex: /^$/ }, // handled specially for light assets
            { name: 'Shapes', regex: /^(text|cube|sphere|cylinder|cone|torus|icosahedron)/i },
            { name: 'Connectors', regex: /^$/ }
        ]
    },
    {
        name: 'DECORATIONS',
        subcategories: [
            { name: 'Banners', regex: /^banner/ },
            { name: 'Small Items', regex: /^(bottle|candle|coin|key|plate)/ },
            { name: 'Wall Decorations', regex: /^(shelf|shelves|sword_shield|torch)/ },
            { name: 'Furniture', regex: /^(bed|chair|stool|table)/ },
            { name: 'Containers', regex: /^(barrel|box|chest|crates|keg|trunk)/ }
        ]
    },
    {
        name: 'CONSTRUCTION',
        subcategories: [
            { name: 'Floors', regex: /^(floor_dirt|floor_tile|floor_wood)/ },
            { name: 'Foundations', regex: /^floor_foundation/ },
            { name: 'Stairs', regex: /^stairs/ },
            { name: 'Ceilings', regex: /^ceiling/ },
            { name: 'Ornaments', regex: /^(barrier|column|pillar|rubble)/ }
        ]
    },
    {
        name: 'WALLS',
        subcategories: [
            { name: 'Walls', regex: /^wall/ }
        ]
    }
];

export function categorizeFilename(filename) {
    for (const category of categoryHierarchy) {
        for (const subcategory of category.subcategories) {
            if (subcategory.regex.test(filename)) {
                return `${category.name} / ${subcategory.name}`;
            }
        }
    }
    if (/^wall/.test(filename)) return 'Walls';
    return 'Other';
}