import React, { useEffect, useRef, useState } from 'react';
import { Button, Tooltip, message } from 'antd';
import {
    BoldOutlined, CodeOutlined, FontSizeOutlined, ItalicOutlined, OrderedListOutlined, PictureOutlined, UnorderedListOutlined,
} from '@ant-design/icons';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { uploadImage } from '../api/discussionAPI';
import TaskImage from './TaskImage';
import { createMention } from './mentions';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // Same limit as the server

const createExtensions = (getMembers, placeholder = '') => [
    StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, defaultProtocol: 'https' } }),
    TaskImage,
    createMention(getMembers),
    Placeholder.configure({ placeholder }),
];

// Descriptions written before the editor existed are plain text
export const textToDoc = (text) => ({
    type: 'doc',
    content: (text || '').split('\n').map((line) => ({
        type: 'paragraph',
        ...(line && { content: [{ type: 'text', text: line }] }),
    })),
});

export const RichView = ({ doc }) => {
    const [extensions] = useState(() => createExtensions(() => []));
    const editor = useEditor({ extensions, content: doc, editable: false }, [doc]);
    return <EditorContent editor={editor} className="rich-text" />;
};

const TOOLS = [
    { label: 'Heading', icon: <FontSizeOutlined />, name: 'heading', run: (c) => c.toggleHeading({ level: 2 }) },
    { label: 'Bold', icon: <BoldOutlined />, name: 'bold', run: (c) => c.toggleBold() },
    { label: 'Italic', icon: <ItalicOutlined />, name: 'italic', run: (c) => c.toggleItalic() },
    { label: 'Bulleted list', icon: <UnorderedListOutlined />, name: 'bulletList', run: (c) => c.toggleBulletList() },
    { label: 'Numbered list', icon: <OrderedListOutlined />, name: 'orderedList', run: (c) => c.toggleOrderedList() },
    { label: 'Code', icon: <CodeOutlined />, name: 'codeBlock', run: (c) => c.toggleCodeBlock() },
];

const imagesIn = (transfer) => [...(transfer?.files || [])].filter((file) => file.type.startsWith('image/'));

// onSubmit(doc): saves; the editor stays open, with its text, if it throws
// onCancel: optional. clearOnSubmit: empties the editor, for writing another comment
// submitLabel: leave it out to have no button, for an editor that is part of a form
// onChange(doc): optional; doc is undefined when empty. addImage(file): resolves to { _id }
export const RichEditor = ({ label, doc, placeholder, members, taskId, submitLabel, onSubmit, onCancel, onChange, autoFocus, clearOnSubmit,
    addImage = (file) => uploadImage(taskId, file) }) => {
    const membersRef = useRef(members);
    membersRef.current = members;
    const fileInput = useRef(null);
    const [uploading, setUploading] = useState(0);
    const [saving, setSaving] = useState(false);
    const [extensions] = useState(() => createExtensions(() => membersRef.current, placeholder));

    // The editor keeps its first handlers, so they reach the latest functions through this
    const actions = useRef({});

    const editor = useEditor({
        extensions,
        content: doc,
        autofocus: autoFocus ? 'end' : false,
        onUpdate: ({ editor: e }) => actions.current.changed(e.isEmpty ? undefined : e.getJSON()),
        editorProps: {
            attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label },
            handlePaste: (view, event) => {
                const files = imagesIn(event.clipboardData);
                // Office apps add a picture of copied text; the text is what's wanted
                if (!files.length || event.clipboardData.getData('text/plain')) return false;
                actions.current.addImages(files);
                return true;
            },
            handleDrop: (view, event, slice, moved) => {
                const files = imagesIn(event.dataTransfer);
                if (moved || !files.length) return false;
                event.preventDefault();
                actions.current.addImages(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
                return true;
            },
            handleKeyDown: (view, event) => {
                if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return false;
                actions.current.submit();
                return true;
            },
        },
    });

    actions.current.changed = (value) => onChange?.(value);

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            isEmpty: e.isEmpty,
            active: TOOLS.filter((tool) => e.isActive(tool.name)).map((tool) => tool.name),
        }),
    });

    actions.current.addImages = async (files, position) => {
        for (const file of files) {
            if (!IMAGE_TYPES.includes(file.type)) {
                message.error('Images must be PNG, JPEG, GIF or WebP');
                continue;
            }
            if (file.size > MAX_IMAGE_BYTES) {
                message.error(`${file.name} is larger than 5 MB`);
                continue;
            }
            setUploading((n) => n + 1);
            try {
                const { _id } = await addImage(file);
                if (editor.isDestroyed) return;
                const at = Math.min(position ?? editor.state.selection.to, editor.state.doc.content.size);
                const alt = file.name.replace(/\.\w+$/, '');
                editor.chain().insertContentAt(at, { type: 'image', attrs: { id: _id, alt } }).run();
            } catch (error) {
                message.error(error.message);
            } finally {
                setUploading((n) => n - 1);
            }
        }
    };

    actions.current.submit = async () => {
        if (saving || uploading) return;
        setSaving(true);
        try {
            await onSubmit(editor.getJSON());
            if (clearOnSubmit && !editor.isDestroyed) editor.commands.clearContent();
        } catch (error) {
            message.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    useEffect(() => {
        editor.setEditable(!saving);
    }, [editor, saving]);

    return (
        <div className="rich-editor">
            <EditorContent editor={editor} className="rich-text" />
            <div className="rich-toolbar">
                {TOOLS.map((tool) => (
                    <Tooltip key={tool.name} title={tool.label} mouseEnterDelay={0.5}>
                        <Button
                            type="text"
                            size="small"
                            icon={tool.icon}
                            aria-label={tool.label}
                            aria-pressed={state.active.includes(tool.name)}
                            onMouseDown={(e) => e.preventDefault()} // Keep the selection
                            onClick={() => tool.run(editor.chain().focus()).run()}
                        />
                    </Tooltip>
                ))}
                <Tooltip title="Add image. You can also paste or drop one." mouseEnterDelay={0.5}>
                    <Button type="text" size="small" icon={<PictureOutlined />} aria-label="Add image" loading={uploading > 0}
                        onClick={() => fileInput.current.click()} />
                </Tooltip>
                <input
                    ref={fileInput}
                    type="file"
                    accept={IMAGE_TYPES.join(',')}
                    multiple
                    hidden
                    onChange={(e) => {
                        actions.current.addImages([...e.target.files]);
                        e.target.value = ''; // So the same file can be chosen again
                    }}
                />
                {submitLabel && (
                    <span className="rich-submit">
                        {onCancel && <Button size="small" type="text" onClick={onCancel}>Cancel</Button>}
                        <Button size="small" type="primary" loading={saving} disabled={uploading > 0 || (clearOnSubmit && state.isEmpty)}
                            onClick={() => actions.current.submit()}>
                            {submitLabel}
                        </Button>
                    </span>
                )}
            </div>
        </div>
    );
};
