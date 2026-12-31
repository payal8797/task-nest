// Ant Design theme. The same colours are CSS variables in index.css; keep them in step.
export const theme = {
    token: {
        colorPrimary: '#0f6b6b',
        colorInfo: '#0f6b6b',
        colorLink: '#0f6b6b',
        colorError: '#b5432a',
        colorTextBase: '#16292b',
        colorTextSecondary: '#566a6c',
        colorTextDescription: '#566a6c',
        colorTextPlaceholder: '#667a7c',
        colorBorder: '#c9d6d6',
        colorBorderSecondary: '#dde6e6',
        borderRadius: 8,
        fontFamily: "'Geist Variable', system-ui, sans-serif",
    },
    components: {
        Select: { optionSelectedBg: '#d9eeec', optionActiveBg: '#f1f5f5' },
        Button: { primaryShadow: 'none', defaultShadow: 'none', dangerShadow: 'none' },
        Form: { verticalLabelPadding: '0 0 4px' },
    },
};
