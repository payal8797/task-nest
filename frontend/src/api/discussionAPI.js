import client from './client';

export const fetchTimeline = (taskId) => client.get(`/tasks/${taskId}/timeline`);
export const addComment = (taskId, body) => client.post(`/tasks/${taskId}/comments`, { body });
export const editComment = (commentId, body) => client.put(`/comments/${commentId}`, { body });
export const deleteComment = (commentId) => client.delete(`/comments/${commentId}`);

export const uploadImage = (taskId, file) =>
    client.post(`/tasks/${taskId}/images`, file, { headers: { 'Content-Type': file.type } });

// Images need the login token, so a plain <img src> can't load them. They are fetched once
// and kept as local URLs until the page is closed.
const imageUrls = new Map();
export const loadImage = (imageId) => {
    if (!imageUrls.has(imageId)) {
        const url = client
            .get(`/images/${encodeURIComponent(imageId)}`, { responseType: 'blob' })
            .then((blob) => URL.createObjectURL(blob));
        url.catch(() => imageUrls.delete(imageId)); // Allow another try
        imageUrls.set(imageId, url);
    }
    return imageUrls.get(imageId);
};

// Images added before their task exists. They stay in this tab, with an ID of their own,
// until the task is created.
const heldFiles = new Map();
export const holdImage = async (file) => {
    const _id = `held-${heldFiles.size + 1}`;
    heldFiles.set(_id, file);
    imageUrls.set(_id, Promise.resolve(URL.createObjectURL(file)));
    return { _id };
};
export const heldFile = (imageId) => heldFiles.get(imageId);

// Files other than images in the text. Sent as plain data, whatever they hold.
export const uploadFile = (taskId, file) =>
    client.post(`/tasks/${taskId}/files`, file, { params: { name: file.name }, headers: { 'Content-Type': 'application/octet-stream' } });
export const deleteFile = (fileId) => client.delete(`/files/${fileId}`);
export const downloadFile = async ({ _id, name }) => {
    const url = URL.createObjectURL(await client.get(`/files/${_id}`, { responseType: 'blob' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000); // Once the browser has saved it
};
