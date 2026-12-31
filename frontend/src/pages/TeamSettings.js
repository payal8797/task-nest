import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, List, Modal, Select, Space, Spin, Tag, Typography, message } from 'antd';
import { createInvite, fetchTeam, removeMember, renameTeam, updateMemberRole } from '../api/teamAPI';
import { useApp } from '../context/AppContext';

const TeamSettings = () => {
    const { user, team, refresh } = useApp();
    const [details, setDetails] = useState(null);
    const [name, setName] = useState('');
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
            content: 'Their tasks stay in the team and become unassigned.',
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

    if (!details) return <Spin style={{ display: 'block', marginTop: 48 }} />;
    const isAdmin = details.role === 'admin';

    return (
        <div style={{ maxWidth: 720 }}>
            <Typography.Title level={2} style={{ marginTop: 0 }}>{details.name}</Typography.Title>

            {isAdmin && (
                <Card title="Team name" style={{ marginBottom: 16 }}>
                    <Space.Compact style={{ width: '100%' }}>
                        <Input aria-label="Team name" value={name} onChange={(e) => setName(e.target.value)} />
                        <Button type="primary" disabled={!name.trim() || name === details.name}
                            onClick={() => run(() => renameTeam(team._id, name), 'Team renamed')}>
                            Rename
                        </Button>
                    </Space.Compact>
                </Card>
            )}

            {isAdmin && (
                <Card title="Invite people" style={{ marginBottom: 16 }}>
                    <Typography.Paragraph>
                        Anyone with the link can join as a member. It works for 7 days, and creating a new link turns off the old one.
                    </Typography.Paragraph>
                    {inviteLink && <Typography.Paragraph copyable code>{inviteLink}</Typography.Paragraph>}
                    <Button onClick={handleInvite}>{inviteLink ? 'Create a new link' : 'Create invite link'}</Button>
                </Card>
            )}

            <Card title={`Members (${details.members.length})`}>
                <List
                    dataSource={details.members}
                    rowKey="_id"
                    renderItem={(member) => (
                        <List.Item
                            actions={[
                                isAdmin ? (
                                    <Select
                                        key="role"
                                        aria-label={`Role of ${member.name}`}
                                        value={member.role}
                                        style={{ width: 110 }}
                                        options={[{ value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }]}
                                        onChange={(role) => run(() => updateMemberRole(team._id, member._id, role), 'Role updated')}
                                    />
                                ) : <Tag key="role">{member.role}</Tag>,
                                ...(isAdmin || member._id === user._id
                                    ? [<Button key="remove" type="link" danger onClick={() => confirmRemove(member)}>
                                        {member._id === user._id ? 'Leave' : 'Remove'}
                                    </Button>]
                                    : []),
                            ]}
                        >
                            <List.Item.Meta title={member.name} description={member.email} />
                        </List.Item>
                    )}
                />
            </Card>
        </div>
    );
};

export default TeamSettings;
