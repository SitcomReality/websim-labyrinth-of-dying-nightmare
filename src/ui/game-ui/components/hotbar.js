import { Component } from '../component.js';

export class Hotbar extends Component {
    constructor(parentElement) {
        super(parentElement);
        this.element = this.createElement('div', 'hotbar-container');
        this.slots = [];
        this.createSlots(8);
        this.addDragAndDropListeners();
        this.parentElement.appendChild(this.element);
    }

    createSlots(count) {
        for (let i = 0; i < count; i++) {
            const slot = this.createElement('div', 'hotbar-slot');
            slot.dataset.slotId = i;
            
            // Example draggable item
            if (i < 2) {
                const item = this.createElement('div', 'hotbar-item', `Item ${i+1}`);
                item.draggable = true;
                item.dataset.itemId = `item-${i+1}`;
                slot.appendChild(item);
            }

            this.slots.push(slot);
            this.element.appendChild(slot);
        }
    }

    addDragAndDropListeners() {
        this.element.addEventListener('dragstart', e => {
            if (e.target.classList.contains('hotbar-item')) {
                e.dataTransfer.setData('text/plain', e.target.dataset.itemId);
                e.target.style.opacity = '0.5';
            }
        });

        this.element.addEventListener('dragend', e => {
            if (e.target.classList.contains('hotbar-item')) {
                e.target.style.opacity = '1';
            }
        });
        
        this.element.addEventListener('dragover', e => {
            e.preventDefault();
        });

        this.element.addEventListener('drop', e => {
            e.preventDefault();
            const targetSlot = e.target.closest('.hotbar-slot');
            if (targetSlot) {
                const itemId = e.dataTransfer.getData('text/plain');
                const draggedItem = this.element.querySelector(`[data-item-id="${itemId}"]`);
                if (draggedItem) {
                    // If target slot has an item, swap them
                    const existingItem = targetSlot.querySelector('.hotbar-item');
                    if(existingItem) {
                        draggedItem.parentElement.appendChild(existingItem);
                    }
                    targetSlot.appendChild(draggedItem);
                }
            }
        });
    }
}