import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel, IonBadge, IonIcon, IonMenuButton, IonButtons } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, onSnapshot, QuerySnapshot, DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';

interface Message {
  id?: string;
  senderId: string;
  senderEmail?: string;
  receiverEmail: string;
  content: string;
  type: 'text' | 'image' | 'file' | 'location' | 'audio';
  timestamp: any;
  read?: boolean;
  deletedBy?: string[];
}

interface Conversation {
  email: string;
  lastMessage: Message;
  unreadCount: number;
}

@Component({
  selector: 'app-chats',
  templateUrl: './chats.page.html',
  styleUrls: ['./chats.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel, IonBadge, IonIcon, IonMenuButton, IonButtons, CommonModule, FormsModule]
})
export class ChatsPage implements OnInit {
  conversations: Conversation[] = [];
  userEmail = '';

  constructor(private router: Router) { }

  ngOnInit() {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        this.userEmail = user.email?.toLowerCase() || '';
        this.loadConversations();
      }
    });
  }

  loadConversations() {
    // Query all messages and filter in code (since Firestore doesn't support OR)
    const q = query(collection(db, 'messages'));

    onSnapshot(q, (querySnapshot: QuerySnapshot<DocumentData>) => {
      const allMessages = querySnapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];

      // Filter messages where user is involved and not deleted by user
      const userMessages = allMessages.filter(msg =>
        (msg.senderEmail === this.userEmail || msg.receiverEmail === this.userEmail) &&
        (!msg.deletedBy || !msg.deletedBy.includes(this.userEmail))
      );

      // Clear map
      this.conversationMap.clear();

      // Group by conversation partner
      userMessages.forEach(msg => {
        const otherEmail = msg.senderEmail === this.userEmail ? msg.receiverEmail : msg.senderEmail;
        if (!otherEmail) return;

        if (!this.conversationMap.has(otherEmail)) {
          this.conversationMap.set(otherEmail, {
            email: otherEmail,
            lastMessage: msg,
            unreadCount: 0
          });
        }
        const conv = this.conversationMap.get(otherEmail)!;
        // Update last message if more recent
        if (!conv.lastMessage.timestamp || msg.timestamp > conv.lastMessage.timestamp) {
          conv.lastMessage = msg;
        }
        // Count unread (only if user is receiver)
        if (msg.receiverEmail === this.userEmail && !msg.read) {
          conv.unreadCount++;
        }
      });

      this.updateConversations();
    }, (error: any) => {
      console.error('Error loading conversations:', error);
    });
  }

  private conversationMap = new Map<string, Conversation>();

  private updateConversations() {
    this.conversations = Array.from(this.conversationMap.values()).sort((a, b) => {
      const timeA = a.lastMessage.timestamp?.toMillis?.() || 0;
      const timeB = b.lastMessage.timestamp?.toMillis?.() || 0;
      return timeB - timeA;
    });
    console.log('Conversations updated:', this.conversations.length);
  }

  openChat(email: string) {
    this.router.navigate(['/chat', email]);
  }
}
