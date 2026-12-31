import React, { useState } from 'react';
import { Select, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { addLabel } from '../api/teamAPI';
import { useApp } from '../context/AppContext';
import { Label } from './bits';

const NEW = 'new-label';

// Picks labels, or creates one by typing a name that doesn't exist yet.
// value: label keys; onChange(keys)
const LabelSelect = ({ id, team, value = [], onChange }) => {
    const { refresh } = useApp();
    const [search, setSearch] = useState('');
    const name = search.trim();
    const { labels } = team;
    const canCreate = name && !labels.some((l) => l.name.toLowerCase() === name.toLowerCase());
    // A label deleted by an admin can still be on a task that was loaded earlier
    const known = value.filter((key) => labels.some((l) => l.key === key));

    const handleChange = async (keys) => {
        setSearch('');
        if (!keys.includes(NEW)) return onChange(keys);
        try {
            const label = await addLabel(team._id, name);
            await refresh();
            onChange([...known, label.key]);
        } catch (error) {
            message.error(error.message);
        }
    };

    return (
        <Select
            id={id}
            mode="multiple"
            placeholder="No labels"
            maxLength={30}
            value={known}
            onChange={handleChange}
            searchValue={search}
            onSearch={setSearch}
            filterOption={(input, option) => option.value === NEW || option.name.toLowerCase().includes(input.trim().toLowerCase())}
            options={[
                ...labels.map((label) => ({ value: label.key, name: label.name, label: <Label label={label} /> })),
                ...(canCreate ? [{ value: NEW, name, label: <span className="icon-label"><PlusOutlined />Create “{name}”</span> }] : []),
            ]}
            tagRender={({ value: key, onClose }) => {
                const label = labels.find((l) => l.key === key);
                return label ? (
                    <span className="label-tag" onMouseDown={(e) => e.preventDefault()}>
                        <Label label={label} />
                        <button type="button" aria-label={`Remove label ${label.name}`} onClick={onClose}>×</button>
                    </span>
                ) : null;
            }}
            dropdownRender={(menu) => <>{menu}<p className="label-note">Shared by all projects in this team</p></>}
            notFoundContent="Type a name to create a label"
        />
    );
};

export default LabelSelect;
