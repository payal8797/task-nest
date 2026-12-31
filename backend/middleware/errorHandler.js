const errorHandler = (err, req, res, next) => {
    // Problems with the request itself, such as a body that is too large
    if (err.status >= 400 && err.status < 500) {
        const message = err.type === 'entity.too.large' ? 'That is too large. Images can be up to 5 MB, and other files up to 10 MB.' : err.message;
        return res.status(err.status).json({ message });
    }
    console.error(err.stack);
    res.status(500).json({ message: 'Server Error' });
};

module.exports = errorHandler;
