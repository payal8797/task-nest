import React, { useState } from 'react';
import { Button, Input, Select, message } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { updateStatuses } from '../api/teamAPI';
import { StatusIcon } from './bits';
import { CATEGORIES } from './taskOptions';

const MAX_STATUSES = 12; // Same limit as the server

let nextRowId = 0;
const rank = (status) => CATEGORIES.findIndex((c) => c.value === status.category);
const inGroups = (statuses) => [...statuses].sort((a, b) => rank(a) - rank(b));
const toRow = (status) => ({ ...status, rowId: status.key || `new-${nextRowId++}` });

// Edits a team's board columns, grouped by what they mean. Rows stay in the order of the groups.
// Nothing changes until it is saved.
const StatusEditor = ({ teamId, statuses: saved, onSaved }) => {
    const statuses = inGroups(saved);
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
    // Past the edge of its group, a status moves into the next group
    const move = (index, by) =>
        setRows((prev) => {
            const next = [...prev];
            const row = next[index];
            if (next[index + by]?.category === row.category) {
                [next[index], next[index + by]] = [next[index + by], row];
            } else {
                next[index] = { ...row, category: CATEGORIES[rank(row) + by].value };
            }
            return next;
        });
    const add = (category) => setRows((prev) => inGroups([...prev, { ...toRow({ name: '', category }), isNew: true }]));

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
            {CATEGORIES.map((category) => (
                <div key={category.value} className="status-group" role="group" aria-label={category.label}>
                    <h3>{category.label} {category.hint && <small>{category.hint}</small>}</h3>
                    <ol>
                        {rows.map((row, index) => row.category === category.value && (
                            <li key={row.rowId}>
                                <StatusIcon status={row} statuses={rows} />
                                <Input aria-label={`Name of status ${index + 1}`} maxLength={30} placeholder="Status name" value={row.name}
                                    autoFocus={row.isNew} onChange={(e) => edit(row.rowId, { name: e.target.value })} />
                                <span className="status-actions">
                                    <Button type="text" icon={<ArrowUpOutlined />} aria-label={`Move ${row.name} up`}
                                        disabled={index === 0 && rank(row) === 0} onClick={() => move(index, -1)} />
                                    <Button type="text" icon={<ArrowDownOutlined />} aria-label={`Move ${row.name} down`}
                                        disabled={index === rows.length - 1 && rank(row) === CATEGORIES.length - 1} onClick={() => move(index, 1)} />
                                    <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove ${row.name}`}
                                        disabled={Boolean(row.key) && kept.length === 1}
                                        onClick={() => setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))} />
                                </span>
                            </li>
                        ))}
                    </ol>
                    <Button type="link" size="small" icon={<PlusOutlined />} disabled={rows.length >= MAX_STATUSES}
                        aria-label={`Add status to ${category.label}`} onClick={() => add(category.value)}>
                        Add status
                    </Button>
                </div>
            ))}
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
            {changed && (
                <div className="status-footer">
                    <Button type="primary" loading={saving} disabled={rows.some((row) => !row.name.trim())} onClick={handleSave}>Save statuses</Button>
                    <Button type="text" onClick={reset}>Undo changes</Button>
                </div>
            )}
        </div>
    );
};

export default StatusEditor;
