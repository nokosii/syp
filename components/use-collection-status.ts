'use client';
import {useEffect,useState} from 'react';
import {api} from '@/lib/api-client';
export interface CollectionStatus{sourceFiles:number;originalTextSources:number;ebookSources:number;ocrTextSources:number;bookVolumes:number;totalPages:number;entries:{id:string;volumes:number;pages:number;indexed:boolean}[]}
export function useCollectionStatus(){const [value,setValue]=useState<CollectionStatus|null>(null);useEffect(()=>{let active=true;const load=()=>{void api<CollectionStatus>('/api/collection-status').then(r=>{if(active)setValue(r);}).catch(()=>{});};load();const timer=window.setInterval(load,60000);return()=>{active=false;window.clearInterval(timer);};},[]);return value;}
