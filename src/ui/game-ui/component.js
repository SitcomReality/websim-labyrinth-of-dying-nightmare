export class Component {
    constructor(parentElement) {
        this.parentElement = parentElement;
        this.element = null;
    }

    createElement(tag, className, content = '') {
        const el = document.createElement(tag);
        if (className) {
            el.className = className;
        }
        if (content) {
            el.innerHTML = content;
        }
        return el;
    }

    show() {
        if (this.element) {
            this.element.style.display = '';
        }
    }

    hide() {
        if (this.element) {
            this.element.style.display = 'none';
        }
    }

    destroy() {
        if (this.element && this.element.parentElement) {
            this.element.parentElement.removeChild(this.element);
        }
        this.element = null;
    }
}

