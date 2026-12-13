import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../core/auth';
import { Chat } from '../../core/chat';
import { Avatar } from '../avatar/avatar'

@Component({
  imports: [RouterLink, RouterLinkActive, Avatar],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  protected auth = inject(Auth);
  protected chat = inject(Chat);
  protected readonly firstName = computed(() => this.auth.user()?.name.split(' ')[0] ?? '');

  constructor() {
    if (this.auth.isLoggedIn() && !this.auth.user()) {
      this.auth.loadMe().subscribe();
    }
  }
}