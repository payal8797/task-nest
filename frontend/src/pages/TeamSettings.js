import React, { useCallback, useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Space, Spin, Typography, message } from 'antd';
import { createInvite, deleteTeam, fetchTeam, removeMember, renameTeam, updateMemberRole } from '../api/teamAPI';
import { useNavigate } from 'react-router-dom';
import LabelEditor from '../components/LabelEditor';
import StatusEditor from '../components/StatusEditor';
import { Person } from '../components/bits';
import { useApp } from '../context/AppContext';

const ROLES = [{ value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }];

const TeamSettings = () => {
    const { user, team, refresh } = useApp();
    const [details, setDetails] = useState(null);
    const [name, setName] = useState('');
    const [confirmText, setConfirmText] = useState(null); // null: delete dialog closed
    const navigate = useNavigate();
    const [inviteLink, setInviteLink] = useState(null);

    const load = useCallback(async () => {
        try {
            const result = await fetchTeam(team._id);
            setDetails(result);
            setName(result.name);
        } catch (error) {
            message.error(error.message);
        }
    }, [team._id]);

    useEffect(() => {
        setDetails(null);
        setInviteLink(null);
        load();
    }, [load]);

    // Runs a change, then reloads the team and the sidebar
    const run = async (change, success) => {
        try {
            await change();
            message.success(success);
            await refresh();
            await load();
        } catch (error) {
            message.error(error.message);
        }
    };

    const handleInvite = async () => {
        try {
            const { token } = await createInvite(team._id);
            setInviteLink(`${window.location.origin}/invite/${token}`);
        } catch (error) {
            message.error(error.message);
        }
    };

    const confirmRemove = (member) => {
        const leaving = member._id === user._id;
        Modal.confirm({
            title: leaving ? `Leave ${details.name}?` : `Remove ${member.name}?`,
            content: `${leaving ? 'Your' : 'Their'} tasks stay in the team and become unassigned.`,
            okText: leaving ? 'Leave' : 'Remove',
            okButtonProps: { danger: true },
            onOk: async () => {
                if (!leaving) return run(() => removeMember(team._id, member._id), 'Member removed');
                try {
                    await removeMember(team._id, member._id);
                    await refresh();
                } catch (error) {
                    message.error(error.message);
                }
            },
        });
    };

    const handleDelete = async () => {
        try {
            await deleteTeam(team._id);
            setConfirmText(null);
            navigate('/my-tasks');
            await refresh();
            message.success('Team deleted');
        } catch (error) {
            message.error(error.message);
        }
    };

    if (!details) return <Spin style={{ display: 'block', marginTop: 48 }} />;
    const isAdmin = details.role === 'admin';

    return (
        <div className="settings">
            <h1 className="page-title">{details.name}</h1>

            <section>
                <h2>Members</h2>
                {details.members.map((member) => (
                    <div className="member" key={member._id}>
                        <Person person={member} />
                        <div className="member-name">
                            <strong>{member.name}{member._id === user._id && ' (you)'}</strong>
                            <span>{member.email}</span>
                        </div>
                        {isAdmin ? (
                            <Select
                                aria-label={`Role of ${member.name}`}
                                value={member.role}
                                style={{ width: 110 }}
                                options={ROLES}
                                onChange={(role) => run(() => updateMemberRole(team._id, member._id, role), 'Role updated')}
                            />
                        ) : (
                            ROLES.find((r) => r.value === member.role).label
                        )}
                        {(isAdmin || member._id === user._id) && (
                            <Button type="text" danger onClick={() => confirmRemove(member)}>
                                {member._id === user._id ? 'Leave' : 'Remove'}
                            </Button>
                        )}
                    </div>
                ))}
            </section>

            {isAdmin && (
                <section>
                    <h2>Invite people</h2>
                    <p>Anyone with the link can join as a member. It works for 7 days, and creating a new link turns off the old one.</p>
                    {inviteLink && <Typography.Paragraph copyable code>{inviteLink}</Typography.Paragraph>}
                    <Button type={inviteLink ? 'default' : 'primary'} onClick={handleInvite}>
                        {inviteLink ? 'Create a new link' : 'Create invite link'}
                    </Button>
                </section>
            )}

            {isAdmin && (
                <section>
                    <h2>Statuses</h2>
                    <p>These are the columns on every board in this team. The type tells TaskNest what a status means: finished tasks, for example, are never overdue.</p>
                    {/* The key starts the editor afresh after a save */}
                    <StatusEditor key={team._id + JSON.stringify(team.statuses)} teamId={team._id} statuses={team.statuses} onSaved={refresh} />
                </section>
            )}

            {isAdmin && (
                <section>
                    <h2>Labels</h2>
                    <p>For tagging tasks in any project. Everyone in the team can add labels while editing a task; only admins can change or delete them.</p>
                    <LabelEditor key={team._id} team={team} onSaved={refresh} />
                </section>
            )}

            {isAdmin && (
                <section>
                    <h2>Team name</h2>
                    <Space.Compact style={{ width: '100%', maxWidth: 420, marginTop: 8 }}>
                        <Input aria-label="Team name" value={name} onChange={(e) => setName(e.target.value)} />
                        <Button disabled={!name.trim() || name === details.name}
                            onClick={() => run(() => renameTeam(team._id, name), 'Team renamed')}>
                            Rename
                        </Button>
                    </Space.Compact>
                </section>
            )}

            {isAdmin && (
                <section>
                    <h2>Delete team</h2>
                    <p>Deletes the team and all of its projects and tasks, for everyone. This cannot be undone.</p>
                    <Button danger onClick={() => setConfirmText('')}>Delete team</Button>
                </section>
            )}

            <Modal
                title={`Delete ${details.name}?`}
                open={confirmText !== null}
                onCancel={() => setConfirmText(null)}
                onOk={handleDelete}
                okText="Delete everything"
                okButtonProps={{ danger: true, disabled: confirmText?.trim() !== details.name }}
            >
                <p style={{ marginBottom: 12 }}>
                    All of its projects and tasks will be deleted. To confirm, type <strong>{details.name}</strong>
                </p>
                <Input aria-label="Team name to confirm" value={confirmText ?? ''} onChange={(e) => setConfirmText(e.target.value)} />
            </Modal>
        </div>
    );
};

export default TeamSettings;
