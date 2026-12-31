import React, { useRef, useState } from 'react';
import { Button, Modal, message } from 'antd';
import {
    CloseOutlined, FileExcelOutlined, FileImageOutlined, FileOutlined, FilePdfOutlined, FilePptOutlined, FileTextOutlined,
    FileWordOutlined, FileZipOutlined, PaperClipOutlined,
} from '@ant-design/icons';
import { deleteFile, downloadFile, uploadFile } from '../api/discussionAPI';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // Same limit as the server

const ICONS = [
    [/\.pdf$/i, FilePdfOutlined],
    [/\.(docx?|odt|rtf|pages)$/i, FileWordOutlined],
    [/\.(xlsx?|ods|csv|numbers)$/i, FileExcelOutlined],
    [/\.(pptx?|odp|key)$/i, FilePptOutlined],
    [/\.(png|jpe?g|gif|webp|svg|heic)$/i, FileImageOutlined],
    [/\.(zip|rar|7z|gz)$/i, FileZipOutlined],
    [/\.(txt|md)$/i, FileTextOutlined],
];

const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} bytes`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// A button to choose files, which can also be dropped on it
const FilePicker = ({ busy, onAdd }) => {
    const input = useRef(null);
    const [over, setOver] = useState(false);

    const add = (list) => {
        const files = [...list].filter((file) => {
            if (file.size > MAX_FILE_BYTES) message.error(`${file.name} is larger than 10 MB`);
            else if (!file.size) message.error(`${file.name} is empty`);
            return file.size > 0 && file.size <= MAX_FILE_BYTES;
        });
        if (files.length) onAdd(files);
    };

    return (
        <>
            <button
                type="button"
                className={`add-files${over ? ' over' : ''}`}
                disabled={Boolean(busy)}
                onClick={() => input.current.click()}
                onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setOver(false);
                    if (!busy) add(e.dataTransfer.files);
                }}
            >
                <PaperClipOutlined aria-hidden="true" /> {busy || 'Add files, or drop them here'}
            </button>
            <input
                ref={input}
                type="file"
                multiple
                hidden
                aria-label="Files to add"
                onChange={(e) => {
                    add(e.target.files);
                    e.target.value = ''; // So the same file can be chosen again
                }}
            />
        </>
    );
};

const FileRow = ({ file, onOpen, onRemove }) => {
    const Icon = ICONS.find(([pattern]) => pattern.test(file.name))?.[1] ?? FileOutlined;
    return (
        <li>
            <Icon className="file-icon" aria-hidden="true" />
            {onOpen ? (
                <button type="button" className="file-name" title="Download" onClick={onOpen}>{file.name}</button>
            ) : (
                <span className="file-name">{file.name}</span>
            )}
            <small>{formatSize(file.size)}</small>
            {onRemove && <Button type="text" size="small" icon={<CloseOutlined />} aria-label={`Remove ${file.name}`} onClick={onRemove} />}
        </li>
    );
};

// Form field for files to add to a task that doesn't exist yet. value: File objects
export const FilesField = ({ value = [], onChange }) => (
    <div className="files">
        {value.length > 0 && (
            <ul>
                {value.map((file, index) => (
                    <FileRow key={`${index} ${file.name}`} file={file} onRemove={() => onChange(value.filter((other) => other !== file))} />
                ))}
            </ul>
        )}
        <FilePicker onAdd={(files) => onChange([...value, ...files])} />
    </div>
);

// The files of a task. onReload: fetches the task again
const TaskFiles = ({ task, user, isAdmin, onReload }) => {
    const [adding, setAdding] = useState(null); // Name of the file on its way

    const handleAdd = async (files) => {
        for (const file of files) {
            setAdding(file.name);
            try {
                await uploadFile(task._id, file);
            } catch (error) {
                message.error(`${file.name}: ${error.message}`);
            }
        }
        await onReload().catch((error) => message.error(error.message));
        setAdding(null);
    };

    const handleDownload = (file) => downloadFile(file).catch(() => message.error(`${file.name} could not be downloaded`));

    const confirmRemove = (file) =>
        Modal.confirm({
            title: `Delete ${file.name}?`,
            content: 'This cannot be undone.',
            okText: 'Delete file',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteFile(file._id);
                    await onReload();
                } catch (error) {
                    message.error(error.message);
                }
            },
        });

    return (
        <section className="files" aria-label="Files">
            {task.files.length > 0 && (
                <>
                    <h2>Files</h2>
                    <ul>
                        {task.files.map((file) => (
                            <FileRow key={file._id} file={file} onOpen={() => handleDownload(file)}
                                onRemove={isAdmin || file.uploadedBy === user._id ? () => confirmRemove(file) : undefined} />
                        ))}
                    </ul>
                </>
            )}
            <FilePicker busy={adding && `Adding ${adding}…`} onAdd={handleAdd} />
        </section>
    );
};

export default TaskFiles;
