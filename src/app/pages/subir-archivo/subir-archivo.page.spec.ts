import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubirArchivoPage } from './subir-archivo.page';

describe('SubirArchivoPage', () => {
  let component: SubirArchivoPage;
  let fixture: ComponentFixture<SubirArchivoPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SubirArchivoPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
