import React, { useEffect, useRef, useState } from 'react';
import { Input, Modal, Spin } from 'antd';
import * as Icons from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { search } from '../api/searchAPI';
import { useApp } from '../context/AppContext';
import { StatusIcon } from './bits';
import { withStatus } from './taskOptions';

const DELAY = 200; // Waits for a pause in typing

// Text with the searched words marked
const Marked = ({ text, words }) => {
    if (!words.length) return text;
    const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    // Every second piece is a match
    return text.split(pattern).map((piece, i) => (i % 2 ? <mark key={i}>{piece}</mark> : piece));
};

// inputRef: for putting the cursor in the box
const SearchBox = ({ inputRef, onClose }) => {
    const { teams, team, selectTeam } = useApp();
    const navigate = useNavigate();
    const [text, setText] = useState('');
    const [found, setFound] = useState(null); // { query, tasks, projects }
    const [error, setError] = useState(null);
    const [active, setActive] = useState(0);
    const query = text.trim();

    useEffect(() => {
        setError(null);
        if (!query) {
            setFound(null);
            return undefined;
        }
        let current = true;
        const timer = setTimeout(async () => {
            try {
                const result = await search(query);
                if (!current) return;
                setFound({ query, ...result });
                setActive(0);
            } catch (err) {
                if (current) setError(err.message);
            }
        }, DELAY);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [query]);

    const words = found ? found.query.split(/\s+/) : [];
    const teamOf = (project) => teams.find((t) => t._id === project.team);
    const place = (project) => (project.team === team?._id ? '' : teamOf(project)?.name); // Only if it's another team
    const results = found ? [
        ...found.projects.map((project) => ({ id: project._id, project, url: `/project/${project._id}` })),
        ...found.tasks.map((task) => ({ id: task._id, task, project: task.project, url: `/task/${task.key}` })),
    ].filter(({ project }) => teamOf(project)) : [];

    const open = ({ project }) => {
        if (project.team !== team?._id) selectTeam(project.team);
        onClose();
    };

    const handleKeyDown = (e) => {
        if (e.nativeEvent.isComposing) return; // Choosing a character, in Japanese for example
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!results.length) return;
            const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
            setActive(next);
            document.getElementById(`result-${next}`)?.scrollIntoView({ block: 'nearest' });
        }
        // While the answer to what was typed is on its way, the list is still the previous one
        if (e.key === 'Enter' && results[active] && found.query === query) {
            navigate(results[active].url);
            open(results[active]);
        }
    };

    const row = (result, index) => {
        const { id, task, project, url } = result;
        const statuses = teamOf(project).statuses;
        const status = task && statuses.find((s) => s.key === withStatus(task, statuses).status);
        const where = [task && project.name, place(project)].filter(Boolean).join(' · ');
        return (
            <Link key={id} id={`result-${index}`} role="option" aria-selected={index === active} tabIndex={-1} to={url}
                onMouseMove={() => setActive(index)}
                onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey) && open(result)}>
                <span className="result-icon" title={status?.name}>
                    {task ? <StatusIcon status={status} statuses={statuses} /> : React.createElement(Icons[project.icon] || Icons.FolderOutlined)}
                </span>
                <span className="result-text">
                    <span>{task && <small><Marked text={task.key} words={words} /> </small>}<Marked text={task ? task.name : project.name} words={words} /></span>
                    {task?.excerpt && <span className="result-excerpt"><Marked text={task.excerpt} words={words} /></span>}
                    {where && <small>{where}</small>}
                </span>
            </Link>
        );
    };

    const projectCount = results.filter((r) => !r.task).length;
    return (
        <div className="search">
            <Input
                ref={inputRef}
                size="large"
                variant="borderless"
                prefix={<Icons.SearchOutlined />}
                suffix={query && found?.query !== query && !error ? <Spin size="small" /> : <span />}
                placeholder="Search tasks and projects"
                maxLength={100}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                role="combobox"
                aria-label="Search tasks and projects"
                aria-expanded={results.length > 0}
                aria-controls="search-results"
                aria-activedescendant={results.length ? `result-${active}` : undefined}
            />
            <div className="search-results" id="search-results" role="listbox" aria-label="Results">
                {projectCount > 0 && <div role="group" aria-label="Projects"><h2>Projects</h2>{results.slice(0, projectCount).map(row)}</div>}
                {results.length > projectCount && (
                    <div role="group" aria-label="Tasks"><h2>Tasks</h2>{results.slice(projectCount).map((r, i) => row(r, projectCount + i))}</div>
                )}
            </div>
            <p className="search-note" role="status">
                {error || (!query && 'Find anything in your teams by its name, description or ID, such as WEBS-42.')
                    || (found?.query === query && !results.length && `Nothing found for “${query}”`)}
            </p>
        </div>
    );
};

// Finds a task or project in any of your teams and goes to it
const SearchDialog = ({ open, onClose }) => {
    const inputRef = useRef(null);
    return (
        // No opening animation, so you can type right away
        <Modal open={open} onCancel={onClose} footer={null} closable={false} width={600} destroyOnClose className="search-dialog"
            transitionName="" maskTransitionName="" afterOpenChange={(isOpen) => isOpen && inputRef.current?.focus()}>
            <SearchBox inputRef={inputRef} onClose={onClose} />
        </Modal>
    );
};

export default SearchDialog;
