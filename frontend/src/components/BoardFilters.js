import React, { useState } from 'react';
import { Badge, Button, Checkbox, Input, Popover, Select } from 'antd';
import { CloseOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import { DUE_FILTERS, SORTS, UNASSIGNED } from './boardLogic';
import { PRIORITIES, memberOptions } from './taskOptions';

// The row above a board: text, a "Filter" button with the rest, sorting, and a tag for each
// filter that is on. filters: as matches() takes them; onChange(name, value): no value turns it off
const BoardFilters = ({ filters, onChange, onClear, statuses, labels, members, onlyMine, sort, onSort }) => {
    const [open, setOpen] = useState(false);
    const people = [{ value: UNASSIGNED, label: 'Unassigned' }, ...memberOptions(members)];
    const fields = [
        { name: 'due', label: 'Due date', any: 'Any due date', options: DUE_FILTERS.map(({ value, label }) => ({ value, label })) },
        { name: 'status', label: 'Status', any: 'Any status', options: statuses.map((s) => ({ value: s.key, label: s.name })) },
        { name: 'priority', label: 'Priority', any: 'Any priority', options: PRIORITIES, tag: (label) => `${label} priority` },
        ...(labels.length ? [{ name: 'label', label: 'Label', any: 'Any label', options: labels.map((l) => ({ value: l.key, label: l.name })) }] : []),
        ...(onlyMine ? [] : [{ name: 'assignee', label: 'Assignee', any: 'Anyone', options: people }]),
    ];
    const tags = [
        ...fields.filter(({ name }) => filters[name]).map(({ name, options, tag = (label) => label }) => ({
            name, text: tag(options.find((o) => o.value === filters[name])?.label ?? '…'),
        })),
        ...(filters.blocked ? [{ name: 'blocked', text: 'Blocked' }] : []),
    ];

    const form = (
        // Escape closes it, as it does for dialogs
        <div className="filter-form" role="group" aria-label="Filters" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
            {fields.map(({ name, label, any, options }) => (
                <React.Fragment key={name}>
                    <label htmlFor={`filter-${name}`}>{label}</label>
                    <Select id={`filter-${name}`} allowClear showSearch={options.length > 8} optionFilterProp="label" placeholder={any}
                        options={options} value={filters[name]} onChange={(value) => onChange(name, value)} />
                </React.Fragment>
            ))}
            <Checkbox checked={Boolean(filters.blocked)} onChange={(e) => onChange('blocked', e.target.checked ? 'yes' : undefined)}>
                Only blocked tasks
            </Checkbox>
        </div>
    );

    return (
        <div className="filters">
            <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Find on this board"
                aria-label="Find on this board"
                value={filters.text}
                onChange={(e) => onChange('text', e.target.value)}
                style={{ width: 200 }}
            />
            <Popover content={form} trigger="click" placement="bottomLeft" arrow={false} open={open} onOpenChange={setOpen}>
                <Button icon={<FilterOutlined aria-hidden="true" />} aria-expanded={open}>
                    Filter{tags.length > 0 && <Badge count={tags.length} size="small" color="#0f6b6b" title="" />}
                </Button>
            </Popover>
            <Select aria-label="Sort by" style={{ width: 160 }} value={sort} onChange={onSort}
                options={Object.entries(SORTS).map(([value, s]) => ({ value, label: `Sort: ${s.label}` }))} />
            {tags.map(({ name, text }) => (
                <button key={name} type="button" className="filter-tag" aria-label={`Remove filter ${text}`} onClick={() => onChange(name, undefined)}>
                    {text} <CloseOutlined aria-hidden="true" />
                </button>
            ))}
            {(tags.length > 0 || filters.text) && <Button type="link" size="small" onClick={onClear}>Clear filters</Button>}
        </div>
    );
};

export default BoardFilters;
