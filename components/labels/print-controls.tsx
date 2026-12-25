'use client';
import {Printer} from 'lucide-react';
import Button from '@/components/ui/button';
import Link from 'next/link';
export default function PrintControls(){return <div className="qr-print-controls flex flex-wrap gap-2"><Button onClick={()=>window.print()}><Printer size={18}/> Imprimir / Guardar PDF</Button><Link href="/etiquetas-qr" className="app-secondary">Volver a etiquetas</Link></div>;}
