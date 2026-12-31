// Rich text is saved as the JSON document the editor (Tiptap) produces, never as HTML.
// The editor only displays the kinds of content it knows, so nothing in it can run as code.

const MAX_LENGTH = 200000;
const MAX_DEPTH = 40;
const BLOCKS = new Set(['paragraph', 'heading', 'codeBlock', 'blockquote', 'listItem', 'image']);

// Returns { text, mentions, images, isEmpty }, or null if this isn't a document
const readRichText = (doc) => {
    if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content)) return null;
    if (JSON.stringify(doc).length > MAX_LENGTH) return null;

    let text = '';
    const images = new Set();
    const mentions = new Set();

    // Returns false if the document is nested too deeply
    const visit = (node, depth) => {
        if (!node || typeof node !== 'object' || depth > MAX_DEPTH) return false;
        if (node.type === 'text') text += String(node.text ?? '');
        if (node.type === 'hardBreak') text += '\n';
        if (node.type === 'image') images.add(String(node.attrs?.id));
        if (node.type === 'mention') {
            text += `@${node.attrs?.label ?? ''}`;
            mentions.add(String(node.attrs?.id));
        }
        const children = Array.isArray(node.content) ? node.content : [];
        const ok = children.every((child) => visit(child, depth + 1));
        if (BLOCKS.has(node.type) && !text.endsWith('\n')) text += '\n';
        return ok;
    };
    if (!visit(doc, 0)) return null;

    text = text.trim();
    return { text, mentions: [...mentions], images: [...images], isEmpty: !text && !images.size };
};

module.exports = { readRichText };
