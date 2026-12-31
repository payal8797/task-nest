import { heldFile, uploadFile, uploadImage } from './discussionAPI';
import { createTask, updateTask } from './taskAPI';

const heldIds = (node) =>
    node.type === 'image' && heldFile(node.attrs.id) ? [node.attrs.id] : (node.content || []).flatMap(heldIds);

// Points held images to their uploaded copies. Those without one become an empty line.
const replaceHeld = (node, uploaded) => {
    if (node.type === 'image' && heldFile(node.attrs.id)) {
        const id = uploaded.get(node.attrs.id);
        return id ? { ...node, attrs: { ...node.attrs, id } } : { type: 'paragraph' };
    }
    return node.content ? { ...node, content: node.content.map((child) => replaceHeld(child, uploaded)) } : node;
};

// Creates a task whose description may hold images from holdImage(). Images need a task to
// belong to, so the task is saved with its text first.
// Resolves to { task, failed }: how many images could not be added.
const createWithImages = async (data) => {
    const { descriptionDoc: doc } = data;
    const held = doc ? [...new Set(heldIds(doc))] : [];
    if (!held.length) return { task: await createTask(data), failed: 0 };

    const task = await createTask({ ...data, descriptionDoc: replaceHeld(doc, new Map()) });
    const uploaded = new Map();
    for (const id of held) {
        try {
            uploaded.set(id, (await uploadImage(task._id, heldFile(id)))._id);
        } catch {
            // Counted below
        }
    }
    try {
        if (uploaded.size) await updateTask(task._id, { descriptionDoc: replaceHeld(doc, uploaded), finishesCreation: true });
    } catch {
        return { task, failed: held.length };
    }
    return { task, failed: held.length - uploaded.size };
};

// The same, with files to add to the task. Resolves to { task, failed, failedFiles },
// where failedFiles are the names of files that could not be added.
export const createTaskWithImages = async ({ files = [], ...data }) => {
    const result = await createWithImages(data);
    const failedFiles = [];
    for (const file of files) {
        try {
            await uploadFile(result.task._id, file);
        } catch {
            failedFiles.push(file.name);
        }
    }
    return { ...result, failedFiles };
};
