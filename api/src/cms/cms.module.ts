import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../products/product.entity';
import { BlogPost } from './blog-post.entity';
import { BlogController, CmsAdminController, SearchController, SitemapController, TherapistsController } from './cms.controllers';
import { Therapist } from './therapist.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Therapist, BlogPost, Product])],
  controllers: [TherapistsController, BlogController, SitemapController, SearchController, CmsAdminController],
})
export class CmsModule {}
