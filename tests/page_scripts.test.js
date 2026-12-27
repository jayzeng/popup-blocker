describe('page context popup scripts', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    window.__popupBlockerOriginals = null;
    window.__popupBlockerIntervalId = null;
  });

  it('blocks popup APIs and restores them on unblock', () => {
    const originalOpen = window.open;
    const postMessageSpy = jest.spyOn(window, 'postMessage');

    require('../block_popups.js');

    expect(window.__popupBlockerOriginals).toBeTruthy();
    expect(window.open).not.toBe(originalOpen);

    window.open('https://example.com');
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'BLOCKED_POPUP', method: 'open' }),
      '*'
    );

    const link = document.createElement('a');
    link.href = 'https://example.com';
    link.target = '_blank';
    link.click();

    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'BLOCKED_POPUP', method: 'anchor.click' }),
      '*'
    );

    require('../unblock_popups.js');

    expect(window.open).toBe(originalOpen);
    expect(window.__popupBlockerOriginals).toBeNull();
    postMessageSpy.mockRestore();
  });
  it('permits one activated scripted open and cleans up on unblock', () => {
    const originalOpen = window.open;
    const originalClick = HTMLAnchorElement.prototype.click;
    const result = {};
    const open = jest.fn(() => result);
    const click = jest.fn(() => result);
    window.open = open;
    HTMLAnchorElement.prototype.click = click;
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive: true } });
    const add = jest.spyOn(window, 'addEventListener');
    require('../block_popups.js');
    expect(add).toHaveBeenCalledWith('keydown', expect.any(Function), expect.objectContaining({ capture: true }));
    const reset = add.mock.calls.find((call) => call[0] === 'pointerdown')[1];
    reset({ isTrusted: false, pointerType: 'mouse' });
    expect(window.open('https://example.com')).toBeNull();
    reset({ isTrusted: true, pointerType: 'mouse' });
    expect(window.open('https://example.com', '_blank', 'noopener')).toBe(result);
    expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener');
    expect(window.open('https://example.com')).toBeNull();
    reset({ isTrusted: true, pointerType: 'mouse' });
    const link = document.createElement('a');
    link.target = '_blank';
    expect(link.click()).toBe(result);
    expect(link.click()).toBeUndefined();
    expect(click).toHaveBeenCalledTimes(1);
    reset({ isTrusted: true, pointerType: 'mouse' });
    navigator.userActivation.isActive = false;
    expect(window.open('https://example.com')).toBeNull();
    const controller = window.__popupBlockerActivationController;
    require('../unblock_popups.js');
    expect(controller.signal.aborted).toBe(true);
    add.mockRestore();
    delete navigator.userActivation;
    window.open = originalOpen;
    HTMLAnchorElement.prototype.click = originalClick;
  });

});
