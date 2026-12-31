import React, { useEffect, useState } from 'react';
import { Image } from 'antd';
import { Node, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { loadImage } from '../api/discussionAPI';

const ImageView = ({ node, editor, selected }) => {
    const { id, alt } = node.attrs;
    const [url, setUrl] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let current = true;
        loadImage(id).then(
            (result) => current && setUrl(result),
            () => current && setFailed(true)
        );
        return () => { current = false; };
    }, [id]);

    return (
        <NodeViewWrapper className={`rich-image${selected && editor.isEditable ? ' selected' : ''}`}>
            {failed && <span className="rich-image-note">This image could not be loaded</span>}
            {!failed && !url && <span className="rich-image-note">Loading image…</span>}
            {/* Click to enlarge when reading; when editing, a click selects it */}
            {url && (editor.isEditable ? <img src={url} alt={alt} /> : <Image src={url} alt={alt} preview={{ mask: false }} />)}
        </NodeViewWrapper>
    );
};

// An image stored with a task. The document holds only its ID, never an outside address.
const TaskImage = Node.create({
    name: 'image',
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes: () => ({
        id: { default: null, parseHTML: (el) => el.getAttribute('data-task-image'), renderHTML: ({ id }) => ({ 'data-task-image': id }) },
        alt: { default: '' },
    }),
    parseHTML: () => [{ tag: 'img[data-task-image]' }],
    renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
    addNodeView: () => ReactNodeViewRenderer(ImageView),
});

export default TaskImage;
