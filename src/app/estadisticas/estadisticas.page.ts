import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent } from '@ionic/angular/standalone';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';

@Component({
  selector: 'app-estadisticas',
  templateUrl: './estadisticas.page.html',
  styleUrls: ['./estadisticas.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, CommonModule, FormsModule]
})
export class EstadisticasPage implements OnInit {
  stats: {email: string, percentage: number}[] = [];

  constructor() { }

  ngOnInit() {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        await this.loadStats();
      }
    });
  }

  async loadStats() {
    try {
      const user = auth.currentUser;
      if (!user) return;

      // Get all messages involving the user (sent and received)
      const q1 = query(collection(db, 'messages'), where('senderEmail', '==', user.email));
      const q2 = query(collection(db, 'messages'), where('receiverEmail', '==', user.email));

      const [sentSnapshot, receivedSnapshot] = await Promise.all([getDocs(q1), getDocs(q2)]);

      const sentMessages = sentSnapshot.docs.map(doc => doc.data());
      const receivedMessages = receivedSnapshot.docs.map(doc => doc.data());

      // Count messages per contact (combine sent and received)
      const countMap = new Map<string, number>();
      let total = 0;

      // Count sent messages
      sentMessages.forEach(msg => {
        const contact = msg['receiverEmail'];
        countMap.set(contact, (countMap.get(contact) || 0) + 1);
        total++;
      });

      // Count received messages
      receivedMessages.forEach(msg => {
        const contact = msg['senderEmail'];
        countMap.set(contact, (countMap.get(contact) || 0) + 1);
        total++;
      });

      // Calculate percentages
      this.stats = Array.from(countMap.entries())
        .map(([email, count]) => ({
          email,
          percentage: Math.round((count / total) * 100)
        }))
        .sort((a, b) => b.percentage - a.percentage);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }

}
