import React, { useState } from 'react';
import { Button, Input, Modal, Select, Space, message } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { addLabel, deleteLabel, updateLabel } from '../api/teamAPI';
import { LABEL_COLORS } from './bits';

const colorOptions = Object.entries(LABEL_COLORS).map(([value, [background, color]]) => ({
    value,
    label: <span className="icon-label"><span className="swatch" style={{ background, borderColor: color }} />{value[0].toUpperCase() + value.slice(1)}</span>,
}));

// Edits a team's labels. Each change is saved right away.
const LabelEditor = ({ team, onSaved }) => {
    const [newName, setNewName] = useState('');

    // Runs a change; tells whether it worked
    const run = async (change) => {
        try {
            await change();
            await onSaved();
            return true;
        } catch (error) {
            message.error(error.message);
            return false;
        }
    };

    const add = async () => {
        if (newName.trim() && (await run(() => addLabel(team._id, newName)))) setNewName('');
    };

    const rename = async (label, input) => {
        const name = input.value.trim();
        const saved = name && name !== label.name && (await run(() => updateLabel(team._id, label.key, { name })));
        if (!saved) input.value = label.name;
    };

    const confirmDelete = (label) =>
        Modal.confirm({
            title: `Delete the label "${label.name}"?`,
            content: 'It will be taken off every task that has it. The tasks stay.',
            okText: 'Delete label',
            okButtonProps: { danger: true },
            onOk: () => run(() => deleteLabel(team._id, label.key)),
        });

    return (
        <div className="status-editor">
            <ol>
                {team.labels.map((label) => (
                    <li key={label.key}>
                        <Input key={label.name} aria-label={`Name of label ${label.name}`} maxLength={30} defaultValue={label.name}
                            onPressEnter={(e) => e.target.blur()} onBlur={(e) => rename(label, e.target)} />
                        <Select aria-label={`Colour of ${label.name}`} value={label.color} options={colorOptions}
                            onChange={(color) => run(() => updateLabel(team._id, label.key, { color }))} />
                        <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Delete ${label.name}`} onClick={() => confirmDelete(label)} />
                    </li>
                ))}
            </ol>
            <Space.Compact style={{ width: '100%', maxWidth: 420 }}>
                <Input aria-label="New label" placeholder="New label" maxLength={30} value={newName}
                    onChange={(e) => setNewName(e.target.value)} onPressEnter={add} />
                <Button disabled={!newName.trim()} onClick={add}>Add label</Button>
            </Space.Compact>
        </div>
    );
};

export default LabelEditor;
