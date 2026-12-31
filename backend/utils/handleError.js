const handleError = (res, err) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
        return res.status(400).json({ message: err.message });
    }
    if (err.name === 'VersionError') {
        return res.status(409).json({ message: 'Someone else just changed this. Please try again.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server Error' });
};

module.exports = handleError;
