import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Result, Spin, message } from 'antd';
import { acceptInvite, fetchInvite } from '../api/teamAPI';
import { useApp } from '../context/AppContext';

const AcceptInvite = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const { refresh, selectTeam } = useApp();
    const [invite, setInvite] = useState(null);
    const [error, setError] = useState(null);
    const [joining, setJoining] = useState(false);

    useEffect(() => {
        fetchInvite(token).then(setInvite).catch((err) => setError(err.message));
    }, [token]);

    const handleJoin = async () => {
        setJoining(true);
        try {
            const team = await acceptInvite(token);
            await refresh();
            selectTeam(team._id);
            navigate('/my-tasks');
        } catch (err) {
            setJoining(false);
            message.error(err.message);
        }
    };

    if (error) return <Result status="warning" title={error} />;
    if (!invite) return <Spin style={{ display: 'block', marginTop: 48 }} />;
    return (
        <Result
            status="info"
            title={`Join ${invite.team.name}?`}
            subTitle="You'll see all of this team's projects and tasks."
            extra={<Button type="primary" loading={joining} onClick={handleJoin}>Join team</Button>}
        />
    );
};

export default AcceptInvite;
