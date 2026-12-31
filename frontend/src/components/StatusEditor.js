import React, { useState } from 'react';
import { Button, Input, Select, message } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { updateStatuses } from '../api/teamAPI';
import { StatusIcon } from './bits';
import { CATEGORIES } from './taskOptions';

const MAX_STATUSES = 12; // Same limit as the server

let nextRowId = 0;
const toRow = (status) => ({ ...status, rowId: status.key || `new-${nextRowId++}` });

// Edits a team's board columns. Nothing changes until it is saved.
const StatusEditor = ({ teamId, statuses, onSaved }) => {
    const [rows, setRows] = useState(() => statuses.map(toRow));
    const [moves, setMoves] = useState({}); // { removedKey: key its tasks go to }
    const [saving, setSaving] = useState(false);

    const kept = rows.filter((row) => row.key);
    const removed = statuses.filter((s) => !kept.some((row) => row.key === s.key));
    const targetFor = (status) =>
        kept.find((row) => row.key === moves[status.key]) ||
        kept.find((row) => row.category === status.category) ||
        kept[0];

    const changed = JSON.stringify(rows.map(({ key, name, category }) => [key, name, category]))
        !== JSON.stringify(statuses.map(({ key, name, category }) => [key, name, category]));

    const edit = (rowId, changes) => setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...changes } : r)));
    const move = (index, by) =>
        setRows((prev) => {
            const next = [...prev];
            [next[index], next[index + by]] = [next[index + by], next[index]];
            return next;
        });

    const reset = () => {
        setRows(statuses.map(toRow));
        setMoves({});
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await updateStatuses(teamId, {
                statuses: rows.map(({ key, name, category }) => ({ key, name, category })),
                moves: Object.fromEntries(removed.map((s) => [s.key, targetFor(s)?.key])),
            });
            message.success('Statuses saved');
            await onSaved();
        } catch (error) {
            message.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="status-editor">
            <ol>
                {rows.map((row, index) => (
                    <li key={row.rowId}>
                        <StatusIcon status={row} statuses={rows} />
                        <Input aria-label={`Name of status ${index + 1}`} maxLength={30} placeholder="Status name" value={row.name}
                            onChange={(e) => edit(row.rowId, { name: e.target.value })} />
                        <Select aria-label={`Type of status ${index + 1}`} value={row.category} options={CATEGORIES}
                            onChange={(category) => edit(row.rowId, { category })} />
                        <span className="status-actions">
                            <Button type="text" icon={<ArrowUpOutlined />} aria-label={`Move ${row.name} up`} disabled={index === 0} onClick={() => move(index, -1)} />
                            <Button type="text" icon={<ArrowDownOutlined />} aria-label={`Move ${row.name} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)} />
                            <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove ${row.name}`}
                                disabled={Boolean(row.key) && kept.length === 1}
                                onClick={() => setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))} />
                        </span>
                    </li>
                ))}
            </ol>
            {removed.map((status) => (
                <div key={status.key} className="status-moves">
                    Move tasks from <strong>{status.name}</strong> to
                    <Select
                        aria-label={`Move tasks from ${status.name} to`}
                        value={targetFor(status)?.key}
                        options={kept.map((row) => ({ value: row.key, label: row.name }))}
                        onChange={(key) => setMoves((prev) => ({ ...prev, [status.key]: key }))}
                    />
                </div>
            ))}
            <div className="status-footer">
                <Button icon={<PlusOutlined />} disabled={rows.length >= MAX_STATUSES}
                    onClick={() => setRows((prev) => [...prev, toRow({ name: '', category: 'active' })])}>
                    Add status
                </Button>
                {changed && (
                    <>
                        <Button type="primary" loading={saving} onClick={handleSave}>Save statuses</Button>
                        <Button type="text" onClick={reset}>Undo changes</Button>
                    </>
                )}
            </div>
        </div>
    );
};

export default StatusEditor;
