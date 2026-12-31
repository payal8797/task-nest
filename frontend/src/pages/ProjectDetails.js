import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Result, Spin } from 'antd';
import { fetchProjectDetails } from '../api/projectAPI';
import { fetchTasksByProject } from '../api/taskAPI';
import ViewTasks from '../components/ViewTasks';
import { useTeamData } from '../context/TeamData';

const ProjectDetails = () => {
    const { id } = useParams();
    const { projects } = useTeamData();
    const [loaded, setLoaded] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let current = true;
        setLoaded(null);
        setError(null);
        fetchProjectDetails(id)
            .then((details) => current && setLoaded(details))
            .catch((err) => current && setError(err.message));
        return () => { current = false; };
    }, [id]);

    const load = useCallback(() => fetchTasksByProject(id), [id]);

    if (error) return <Result status="warning" title={error} />;
    if (!loaded) return <Spin style={{ display: 'block', marginTop: 48 }} />;

    // The shared list has the latest name after an edit in the sidebar
    const project = projects.find((p) => p._id === id) || loaded;
    return (
        <ViewTasks
            key={id}
            heading={project.name}
            description={project.description}
            load={load}
            teamId={project.team}
            projectId={id}
        />
    );
};

export default ProjectDetails;
