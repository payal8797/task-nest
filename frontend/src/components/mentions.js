import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { ReactRenderer } from '@tiptap/react';
import Mention from '@tiptap/extension-mention';
import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { Person } from './bits';

const MentionList = forwardRef(({ items, command }, ref) => {
    const [selected, setSelected] = useState(0);
    useEffect(() => setSelected(0), [items]);

    const choose = (person) => person && command({ id: person._id, label: person.name });

    useImperativeHandle(ref, () => ({
        onKeyDown: ({ event }) => {
            if (!items.length) return false;
            if (event.key === 'ArrowDown') setSelected((selected + 1) % items.length);
            else if (event.key === 'ArrowUp') setSelected((selected + items.length - 1) % items.length);
            else if (event.key === 'Enter' || event.key === 'Tab') choose(items[selected]);
            else return false;
            return true;
        },
    }));

    return (
        <div className="mention-list" role="listbox" aria-label="People to mention">
            {items.map((person, index) => (
                <button
                    key={person._id}
                    type="button"
                    role="option"
                    aria-selected={index === selected}
                    onMouseDown={(e) => e.preventDefault()} // Keep the cursor in the editor
                    onMouseEnter={() => setSelected(index)}
                    onClick={() => choose(person)}
                >
                    <Person person={person} />{person.name}
                </button>
            ))}
            {!items.length && <span>No one by that name</span>}
        </div>
    );
});

// Typing @ offers the team's members. getMembers: returns the current list
export const createMention = (getMembers) =>
    Mention.configure({
        HTMLAttributes: { class: 'mention' },
        suggestion: {
            items: ({ query }) =>
                getMembers().filter((m) => m.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6),
            render: () => {
                let list;
                const place = async ({ clientRect }) => {
                    const { x, y } = await computePosition({ getBoundingClientRect: clientRect }, list.element, {
                        placement: 'bottom-start',
                        middleware: [offset(6), flip(), shift({ padding: 8 })],
                    });
                    Object.assign(list.element.style, { left: `${x}px`, top: `${y}px` });
                };
                return {
                    onStart: (props) => {
                        list = new ReactRenderer(MentionList, { props, editor: props.editor });
                        Object.assign(list.element.style, { position: 'absolute', left: 0, top: 0, zIndex: 1100 });
                        document.body.appendChild(list.element);
                        if (props.clientRect) place(props);
                    },
                    onUpdate: (props) => {
                        list.updateProps(props);
                        if (props.clientRect) place(props);
                    },
                    onKeyDown: (props) => list.ref?.onKeyDown(props) ?? false,
                    onExit: () => {
                        list.element.remove();
                        list.destroy();
                    },
                };
            },
        },
    });
